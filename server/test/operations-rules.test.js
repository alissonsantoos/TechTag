import test from 'node:test';
import assert from 'node:assert/strict';
import {validDate,remainingValue,canTransition} from '../src/operations-rules.js';
test('validates ISO dates including leap years',()=>{
  for(const v of ['2024-02-29','2026-12-18','2000-01-01'])assert.equal(validDate(v),true);
  for(const v of ['2025-02-29','2026-02-30','2026-13-01','2026-1-01','0000-01-01',null])assert.equal(validDate(v),false);
});
test('straight-line estimate floors at residual and never exceeds acquisition',()=>{
  assert.equal(remainingValue('2025-01-15',120000,12,12000,'2025-07-14'),75000);
  assert.equal(remainingValue('2025-01-15',120000,12,12000,'2025-07-15'),66000);
  assert.equal(remainingValue('2025-01-15',120000,12,12000,'2027-01-01'),12000);
  assert.equal(remainingValue('2025-01-15',120000,12,12000,'2024-01-15'),120000);
  assert.equal(remainingValue('2025-01-15',120000,0,12000,'2025-07-15'),null);
  assert.equal(remainingValue('2025-01-15',120000,12,130000,'2025-07-15'),null);
});
test('only the bound recipient accepts a pending custody term, independent of admin role',()=>{
  assert.equal(canTransition('termo','aberto','aceitar',true,false),false);
  assert.equal(canTransition('termo','aberto','aceitar',false,true),true);
  assert.equal(canTransition('termo','aceito','aceitar',true,true),false);
  assert.equal(canTransition('termo','aberto','concluir',true,true),false);
  assert.equal(canTransition('termo','aberto','arquivar',false,true),false);
  assert.equal(canTransition('termo','aberto','arquivar',true,false),true);
});
test('admin can close maintenance, addenda and inventory but not close licences',()=>{
  for(const c of ['manutencao','aditivo','inventario'])assert.equal(canTransition(c,'aberto','concluir',true,false),true);
  assert.equal(canTransition('licenca','aberto','concluir',true,false),false);
  assert.equal(canTransition('manutencao','aberto','concluir',false,false),false);
  assert.equal(canTransition('manutencao','concluido','arquivar',true,false),false);
});
