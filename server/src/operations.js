import {z} from 'zod';
import {validDate,remainingValue,canTransition} from './operations-rules.js';
const categories=['manutencao','patrimonio','licenca','termo','fornecedor','aditivo','inventario'];
const category=z.enum(categories);
const uuid=z.string().uuid();
const date=z.string().refine(validDate,'Data inválida (AAAA-MM-DD).');
const money=z.number().int().min(0).max(100000000000);
const line=(max=160)=>z.string().trim().min(1).max(max);
const opt=(max=500)=>z.string().trim().max(max).optional().default('');
const schemas={
  manutencao:z.object({tipo:z.enum(['preventiva','corretiva']),descricao:line(3000),tecnico:opt(),fornecedor:opt(),resultado:opt(3000)}).strict(),
  patrimonio:z.object({aquisicao:date,vida_meses:z.number().int().min(1).max(600),residual_centavos:money,fornecedor:opt(),centro_custo:opt(),observacoes:opt(3000)}).strict(),
  licenca:z.object({fabricante:opt(),quantidade:z.number().int().min(1).max(100000),utilizadas:z.number().int().min(0).max(100000),fornecedor:opt(),observacoes:opt(3000)}).strict().refine(x=>x.utilizadas<=x.quantidade,'Licenças usadas excedem a quantidade.'),
  termo:z.object({tipo:z.enum(['entrega','devolucao']),condicao:line(2000),declaracao:line(3000)}).strict(),
  fornecedor:z.object({documento:opt(30),email:opt(254),telefone:opt(50),contato:opt(),observacoes:opt(3000)}).strict(),
  aditivo:z.object({numero:line(),descricao:line(3000)}).strict(),
  inventario:z.object({hostname:line(),serie:opt(),fabricante:opt(),modelo:opt(),sistema:opt(),observacoes:opt(3000)}).strict()
};
const input=z.object({categoria:category,titulo:line(),equipamento_id:uuid.nullable().optional(),responsavel_id:uuid.nullable().optional(),contrato_id:uuid.nullable().optional(),prazo:date.nullable().optional(),valor_centavos:money.nullable().optional(),dados:z.unknown()}).strict();

const inventoryResult=z.enum(['conferido','divergencia','nao_localizado']);
const inventoryInput=z.object({id:uuid,equipamento_id:uuid,resultado:inventoryResult,observacoes:opt(2800)}).strict();
export const inventoryCatalogSQL=`WITH ultimas AS (
  SELECT DISTINCT ON (equipamento_id) equipamento_id,id,dados->>'resultado' AS resultado,dados->>'observacoes' AS observacoes,criado_em
  FROM operacoes WHERE instituicao_id=$1 AND categoria='inventario' AND estado='concluido'
    AND equipamento_id IS NOT NULL AND dados->>'resultado' IN ('conferido','divergencia','nao_localizado')
  ORDER BY equipamento_id,criado_em DESC,id DESC
)
SELECT e.id,e.hostname,e.patrimonio,e.marca,e.modelo,e.tipo_equipamento,e.tipo,e.status,e.localizacao,e.responsavel,e.empresa_locadora,
  coalesce(nullif(e.numero_serie_desktop,''),e.serie,'') AS serie,
  u.id AS conferencia_id,u.resultado,u.observacoes,u.criado_em AS conferido_em
FROM equipamentos e LEFT JOIN ultimas u ON u.equipamento_id=e.id
WHERE e.instituicao_id=$1 AND e.excluido_em IS NULL
ORDER BY lower(e.hostname),e.id`;
export const inventoryConfirmSQL=`WITH equipamento AS (
  SELECT e.* FROM equipamentos e
  WHERE e.instituicao_id=$1 AND e.id=$2 AND e.excluido_em IS NULL FOR SHARE
)
INSERT INTO operacoes(id,instituicao_id,categoria,titulo,equipamento_id,referencia,dados,estado,criado_por,atualizado_por)
SELECT $3,e.instituicao_id,'inventario',e.hostname,e.id,
  concat_ws(' · ',e.hostname, nullif(e.patrimonio,''),nullif(e.marca,''),nullif(e.modelo,''),CASE WHEN e.tipo='Locado' THEN 'Locado' ELSE 'Próprio' END),
  jsonb_build_object('hostname',e.hostname,'serie',coalesce(nullif(e.numero_serie_desktop,''),e.serie,''),'fabricante',e.marca,'modelo',e.modelo,
    'sistema','','observacoes',$6::text,'resultado',$5::text,'tipo',e.tipo,'patrimonio',e.patrimonio,'localizacao',e.localizacao,'responsavel',e.responsavel,'tipo_equipamento',e.tipo_equipamento),
  'concluido',$4,$4 FROM equipamento e ON CONFLICT(id) DO NOTHING RETURNING id`;

const root='/api/operacoes';
const admin=(req,res,next)=>req.user.papel==='admin'?next():res.status(403).json({erro:'Apenas administradores podem administrar operações.'});
const columns='o.id,o.categoria,o.titulo,o.equipamento_id,o.responsavel_id,o.contrato_id,o.referencia,o.dados,o.prazo::text,o.valor_centavos,o.estado,o.aceite_em,o.aceite_por,o.criado_em,o.atualizado_em,(o.destinatario_id=$2) AS pode_aceitar';
const fail=(res,status,erro)=>res.status(status).json({erro});
function decorated(row) {
  const value=row.valor_centavos===null?null:Number(row.valor_centavos);
  const asOf=new Date().toISOString().slice(0,10);
  return {...row,valor_centavos:value,valor_estimado_centavos:row.categoria==='patrimonio'&&value!==null?remainingValue(row.dados.aquisicao,value,row.dados.vida_meses,row.dados.residual_centavos,asOf):null};
}
export function installOperations(app,pool,auth,asyncRoute) {
  app.get(root+'/resumo',auth,admin,asyncRoute(async(req,res)=>{
    const q=await pool.query(`SELECT
      count(*) FILTER (WHERE categoria='manutencao' AND estado='aberto')::int AS manutencoes_abertas,
      count(*) FILTER (WHERE categoria='licenca' AND estado='aberto' AND prazo<=current_date+30)::int AS licencas_alerta,
      count(*) FILTER (WHERE categoria='patrimonio' AND estado='aberto' AND prazo<=current_date+30)::int AS garantias_alerta,
      count(*) FILTER (WHERE categoria='termo' AND estado='aberto')::int AS termos_pendentes,
      count(*) FILTER (WHERE estado='aberto' AND prazo<current_date)::int AS atrasados,
      coalesce(sum(valor_centavos) FILTER (WHERE categoria='patrimonio' AND estado='aberto'),0)::text AS aquisicoes_centavos,
      coalesce(sum(valor_centavos) FILTER (WHERE categoria='manutencao' AND estado='concluido'),0)::text AS manutencao_centavos
      FROM operacoes WHERE instituicao_id=$1`,[req.user.instituicao_id]);
    const sectors=await pool.query(`SELECT coalesce(nullif(e.localizacao,''),'Sem localização') AS localizacao,count(*)::int AS total FROM equipamentos e WHERE e.instituicao_id=$1 AND e.excluido_em IS NULL GROUP BY 1 ORDER BY 2 DESC,1 LIMIT 20`,[req.user.instituicao_id]);
    res.json({...q.rows[0],localizacoes:sectors.rows});
  }));
  app.get(root+'/catalogo',auth,admin,asyncRoute(async(req,res)=>{
    const type=z.enum(['equipamentos','responsaveis','contratos']).parse(req.query.tipo);
    if(type==='contratos'&&!req.plano?.contratos)return fail(res,403,'Contratos não incluídos no plano.');
    const term=z.string().max(160).parse(req.query.q??'');
    const names={equipamentos:'hostname',responsaveis:'nome',contratos:'numero'};
    const name=names[type];
    const q=await pool.query(`SELECT id,${name} AS nome FROM ${type} WHERE instituicao_id=$1 AND excluido_em IS NULL AND strpos(lower(${name}),lower($2))>0 ORDER BY ${name},id LIMIT 101`,[req.user.instituicao_id,term]);
    res.json({itens:q.rows.slice(0,100),mais:q.rows.length>100});
  }));
  app.get(root,auth,asyncRoute(async(req,res)=>{
    const cat=category.parse(req.query.categoria);
    const page=z.coerce.number().int().min(0).max(100000).parse(req.query.pagina??0);
    const term=z.string().max(160).parse(req.query.q??'');
    const isAdmin=req.user.papel==='admin';
    if(cat==='aditivo'&&!req.plano?.contratos) return fail(res,403,'Aditivos exigem plano com contratos.');
    if(!isAdmin&&cat!=='termo') return fail(res,403,'Acesso restrito.');
    const q=await pool.query(`SELECT ${columns} FROM operacoes o WHERE o.instituicao_id=$1 AND o.categoria=$3 AND ($4::boolean OR (o.categoria='termo' AND o.destinatario_id=$2)) AND strpos(lower(o.titulo||' '||o.referencia),lower($5))>0 ORDER BY o.criado_em DESC,o.id DESC LIMIT 51 OFFSET $6`,[req.user.instituicao_id,req.user.id,cat,isAdmin,term,page*50]);
    res.json({itens:q.rows.slice(0,50).map(decorated),mais:q.rows.length>50});
  }));

  // Read the official inventory, including rented assets without a patrimony number.
  app.get(root+'/inventario/cadastro',auth,admin,asyncRoute(async(req,res)=>{
    const q=await pool.query(inventoryCatalogSQL,[req.user.instituicao_id]);
    res.json(q.rows);
  }));
  // Save an immutable verification snapshot associated with the equipment UUID.
  app.post(root+'/inventario/conferir',auth,admin,asyncRoute(async(req,res)=>{
    const v=inventoryInput.parse(req.body);
    if(v.resultado!=='conferido'&&!v.observacoes) return fail(res,400,'Descreva a divergência ou o motivo de não localização.');
    const labels={conferido:'Conferido',divergencia:'Divergência',nao_localizado:'Não localizado'};
    const notes=labels[v.resultado]+(v.observacoes?' — '+v.observacoes:'');
    const q=await pool.query(inventoryConfirmSQL,[req.user.instituicao_id,v.equipamento_id,v.id,req.user.id,v.resultado,notes]);
    if(q.rowCount)return res.status(201).json({id:q.rows[0].id});
    // Safe retry: only acknowledge exactly the same confirmation by the same user.
    const existing=await pool.query("SELECT id FROM operacoes WHERE id=$1 AND instituicao_id=$2 AND equipamento_id=$3 AND criado_por=$4 AND categoria='inventario' AND estado='concluido' AND dados->>'resultado'=$5 AND dados->>'observacoes'=$6",
      [v.id,req.user.instituicao_id,v.equipamento_id,req.user.id,v.resultado,notes]);
    if(existing.rowCount)return res.json({id:v.id});
    return fail(res,409,'Equipamento indisponível ou registro já utilizado. Atualize o inventário.');
  }));

  app.post(root+'/inventario/importar',auth,admin,asyncRoute(async(req,res)=>{
    const items=z.array(schemas.inventario).min(1).max(100).parse(req.body);
    const q=await pool.query(`INSERT INTO operacoes(instituicao_id,categoria,titulo,referencia,dados,criado_por,atualizado_por)
      SELECT $1,'inventario', x->>'hostname','',x,$2,$2 FROM jsonb_array_elements($3::jsonb) x
      ON CONFLICT DO NOTHING RETURNING id`,[req.user.instituicao_id,req.user.id,JSON.stringify(items)]);
    res.status(201).json({importados:q.rowCount,duplicados:items.length-q.rowCount});
  }));
  app.post(root,auth,admin,asyncRoute(async(req,res)=>{
    const x=input.parse(req.body);
    if(x.categoria==='aditivo'&&!req.plano?.contratos) return fail(res,403,'Aditivos exigem plano com contratos.');
    const dados=schemas[x.categoria].parse(x.dados);
    const equip=['manutencao','patrimonio','termo'].includes(x.categoria);
    if(equip!==!!x.equipamento_id || (x.categoria==='termo')!==!!x.responsavel_id || (x.categoria==='aditivo')!==!!x.contrato_id) return fail(res,400,'Selecione as referências exigidas.');
    if(x.categoria==='patrimonio'&&(x.valor_centavos==null||dados.residual_centavos>x.valor_centavos))return fail(res,400,'Informe um valor de aquisição maior ou igual ao residual.');
    if(x.categoria==='termo'&&(x.prazo||x.valor_centavos!=null))return fail(res,400,'O termo não admite prazo ou valor.');
    const client=await pool.connect();
    try {
      await client.query('BEGIN');
      let referencia='',destinatario=null;
      if(x.equipamento_id){
        const r=await client.query('SELECT hostname,patrimonio,marca,modelo,tipo FROM equipamentos WHERE id=$1 AND instituicao_id=$2 AND excluido_em IS NULL FOR SHARE',[x.equipamento_id,req.user.instituicao_id]);
        if(!r.rowCount){await client.query('ROLLBACK');return fail(res,404,'Equipamento não encontrado.');}
        const e=r.rows[0];
        if(x.categoria==='patrimonio'&&e.tipo!=='Proprio'){await client.query('ROLLBACK');return fail(res,400,'Depreciação disponível apenas para equipamentos próprios.');}
        referencia=[e.hostname,e.patrimonio,e.marca,e.modelo].filter(Boolean).join(' · ');
      }
      if(x.responsavel_id){
        const r=await client.query('SELECT nome,email FROM responsaveis WHERE id=$1 AND instituicao_id=$2 AND excluido_em IS NULL FOR SHARE',[x.responsavel_id,req.user.instituicao_id]);
        if(!r.rowCount){await client.query('ROLLBACK');return fail(res,404,'Responsável não encontrado.');}
        referencia+=' · '+r.rows[0].nome;
        const u=await client.query("SELECT id FROM usuarios WHERE instituicao_id=$1 AND ativo AND lower(email)=lower($2) AND email<>''",[req.user.instituicao_id,r.rows[0].email]);
        destinatario=u.rows[0]?.id??null;
      }
      if(x.contrato_id){
        const r=await client.query('SELECT numero,fornecedor FROM contratos WHERE id=$1 AND instituicao_id=$2 AND excluido_em IS NULL FOR SHARE',[x.contrato_id,req.user.instituicao_id]);
        if(!r.rowCount){await client.query('ROLLBACK');return fail(res,404,'Contrato não encontrado.');}
        referencia=[r.rows[0].numero,r.rows[0].fornecedor].join(' · ');
      }
      const q=await client.query(`INSERT INTO operacoes (instituicao_id,categoria,titulo,equipamento_id,responsavel_id,contrato_id,referencia,dados,prazo,valor_centavos,destinatario_id,criado_por,atualizado_por) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$12) RETURNING id`,[req.user.instituicao_id,x.categoria,x.titulo,x.equipamento_id??null,x.responsavel_id??null,x.contrato_id??null,referencia,JSON.stringify(dados),x.prazo??null,x.valor_centavos??null,destinatario,req.user.id]);
      await client.query('COMMIT');res.status(201).json({id:q.rows[0].id,destinatario_vinculado:!!destinatario});
    }catch(e){await client.query('ROLLBACK');throw e;}finally{client.release();}
  }));
  app.patch(root+'/:id',auth,admin,asyncRoute(async(req,res)=>{
    const id=uuid.parse(req.params.id);
    const x=z.object({titulo:line(),prazo:date.nullable(),valor_centavos:money.nullable(),dados:z.unknown()}).strict().parse(req.body);
    const q=await pool.query("SELECT categoria FROM operacoes WHERE instituicao_id=$1 AND id=$2 AND estado='aberto'",[req.user.instituicao_id,id]);
    const cat=q.rows[0]?.categoria;
    if(!cat||cat==='termo')return fail(res,409,'Apenas registros abertos que não sejam termos podem ser editados.');
    if(cat==='aditivo'&&!req.plano?.contratos)return fail(res,403,'Aditivos exigem plano com contratos.');
    const dados=schemas[cat].parse(x.dados);
    if(cat==='patrimonio'&&(x.valor_centavos==null||dados.residual_centavos>x.valor_centavos))return fail(res,400,'Valor de aquisição inválido.');
    const changed=await pool.query("UPDATE operacoes SET titulo=$3,dados=$4,prazo=$5,valor_centavos=$6,atualizado_por=$7,atualizado_em=now() WHERE instituicao_id=$1 AND id=$2 AND estado='aberto' AND categoria<>'termo' RETURNING id",[req.user.instituicao_id,id,x.titulo,JSON.stringify(dados),x.prazo,x.valor_centavos,req.user.id]);
    if(!changed.rowCount)return fail(res,409,'Registro já encerrado.');
    res.json({id});
  }));
  app.post(root+'/:id/acao',auth,asyncRoute(async(req,res)=>{
    const id=uuid.parse(req.params.id);
    const {acao,confirmacao}=z.object({acao:z.enum(['concluir','arquivar','aceitar']),confirmacao:z.literal(true)}).strict().parse(req.body);
    const c=await pool.connect();
    try{
      await c.query('BEGIN');
      const q=await c.query('SELECT categoria,estado,destinatario_id FROM operacoes WHERE instituicao_id=$1 AND id=$2 FOR UPDATE',[req.user.instituicao_id,id]);
      const r=q.rows[0],isAdmin=req.user.papel==='admin',isRecipient=r?.destinatario_id===req.user.id;
      if(!r||(!isAdmin&&!isRecipient)){await c.query('ROLLBACK');return fail(res,404,'Registro não encontrado.');}
      if(r.categoria==='aditivo'&&!req.plano?.contratos){await c.query('ROLLBACK');return fail(res,403,'Aditivos exigem plano com contratos.');}
      if(!confirmacao||!canTransition(r.categoria,r.estado,acao,isAdmin,isRecipient)){await c.query('ROLLBACK');return fail(res,409,'Ação não permitida para este registro.');}
      const state={concluir:'concluido',arquivar:'arquivado',aceitar:'aceito'}[acao];
      await c.query(`UPDATE operacoes SET estado=$3,atualizado_em=now(),atualizado_por=$4,aceite_em=CASE WHEN $3='aceito' THEN now() ELSE aceite_em END,aceite_por=CASE WHEN $3='aceito' THEN $5 ELSE aceite_por END WHERE instituicao_id=$1 AND id=$2`,[req.user.instituicao_id,id,state,req.user.id,req.user.nome]);
      await c.query('COMMIT');res.json({estado:state});
    }catch(e){await c.query('ROLLBACK');throw e;}finally{c.release();}
  }));
  app.get(root+'/:id/auditoria',auth,admin,asyncRoute(async(req,res)=>{
    const id=uuid.parse(req.params.id);
    const q=await pool.query('SELECT a.acao,a.usuario_id,a.criado_em,a.anterior,a.posterior FROM operacoes_auditoria a JOIN operacoes o ON o.id=a.operacao_id AND o.instituicao_id=a.instituicao_id WHERE a.instituicao_id=$1 AND a.operacao_id=$2 AND ($3::boolean OR o.categoria<>\'aditivo\') ORDER BY a.id DESC LIMIT 100',[req.user.instituicao_id,id,!!req.plano?.contratos]);
    res.json(q.rows);
  }));
}
