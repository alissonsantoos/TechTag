import 'dotenv/config';
import pg from 'pg';

const pool = new pg.Pool({
  connectionString: process.env.DATABASE_URL
});

try {
  const resultado = await pool.query(`
    SELECT
      current_database() AS banco,
      current_user AS usuario
  `);

  console.log('CONEXÃO REALIZADA COM SUCESSO!');
  console.table(resultado.rows);

  const colunas = await pool.query(`
    SELECT column_name
    FROM information_schema.columns
    WHERE table_name = 'equipamentos'
      AND column_name IN ('localizacao', 'empresa_locadora')
    ORDER BY column_name;
  `);

  console.log('CAMPOS DO INVENTÁRIO:');
  console.table(colunas.rows);

} catch (erro) {
  console.error('ERRO:', erro.message);
} finally {
  await pool.end();
}
