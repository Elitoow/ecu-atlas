const test = require('node:test');
const assert = require('node:assert/strict');
const core = require('../assets/data-core.js');

test('value knowledge distinguishes explicit presence, absence, zero, and ND', () => {
  assert.equal(core.classifyValue(true), 'present');
  assert.equal(core.classifyValue(false), 'absent');
  assert.equal(core.classifyValue(0), 'absent');
  assert.equal(core.classifyValue('ND'), 'unknown');
  assert.equal(core.classifyValue('not documented'), 'unknown');
  assert.equal(core.classifyValue('Não indicado'), 'unknown');
  assert.equal(core.classifyValue('Hall sensor'), 'documented');
});

test('schema maps all 63 technical master headers to unique import keys', () => {
  assert.equal(core.TECHNICAL_FIELDS.length, 63);
  assert.equal(new Set(core.TECHNICAL_FIELDS.map(field => field.key)).size, 63);
  assert.ok(core.TECHNICAL_FIELDS.some(field => field.aliases.includes('Hall')));
  assert.ok(core.TECHNICAL_FIELDS.some(field => field.aliases.includes('Proteção / IP')));
});

test('CSV parser handles quoted commas, semicolons, and line breaks', () => {
  assert.deepEqual(core.parseCsv('manufacturer,model,notes\n"Maker A","Unit, One","line 1\nline 2"'), [
    ['manufacturer', 'model', 'notes'], ['Maker A', 'Unit, One', 'line 1\nline 2']
  ]);
  assert.deepEqual(core.parseCsv('Marca;Modelo;Hall\n"Marca; A";"Módulo 1";Sim'), [
    ['Marca', 'Modelo', 'Hall'], ['Marca; A', 'Módulo 1', 'Sim']
  ]);
});

test('CSV import maps master headers and normalizes ND without turning it into absence', () => {
  const result = core.parseDataset('atlas.csv', 'Marca;Modelo;Hall;CAN;Peso\nFictional Lab;Unit 01;Sim;ND;0');
  assert.equal(result.ok, true);
  assert.deepEqual(result.records[0].specs.hall_input, true);
  assert.equal(result.records[0].specs.can, null);
  assert.equal(core.classifyValue(result.records[0].specs.can), 'unknown');
  assert.equal(core.classifyValue(result.records[0].specs.weight), 'absent');
});

test('JSON import requires envelope, brand/model strings, and scalar spec values', () => {
  const good = core.parseDataset('atlas.json', JSON.stringify({
    format: 'ecu-atlas-dataset', schemaVersion: 1,
    records: [{ brand: 'Fictional Lab', model: 'Unit 01', specs: { can: false, total_inputs: 0 } }]
  }));
  assert.equal(good.ok, true);
  assert.equal(good.records[0].specs.can, false);
  const bad = core.parseDataset('bad.json', JSON.stringify({format:'ecu-atlas-dataset',schemaVersion:1,records:[{brand:'',model:'Unit',specs:{can:{enabled:true}}}]}));
  assert.equal(bad.ok, false);
  assert.ok(bad.errors.some(error => /brand/i.test(error)));
  assert.ok(bad.errors.some(error => /scalar/i.test(error)));
});

test('duplicate brand/model keys are rejected case-insensitively', () => {
  const result = core.validateDataset({format:'ecu-atlas-dataset',schemaVersion:1,records:[
    {brand:'Demo Lab',model:'Unit A'},{brand:' demo lab ',model:'unit a'}
  ]});
  assert.equal(result.ok, false);
  assert.ok(result.errors.some(error => /duplicate/i.test(error)));
});

test('unknown scalar fields are retained and reported without HTML interpretation', () => {
  const result = core.validateDataset({format:'ecu-atlas-dataset',schemaVersion:1,records:[
    {brand:'<img src=x onerror=alert(1)>',model:'Unit 01',specs:{mystery_probe:'<script>alert(1)</script>'}}
  ]});
  assert.equal(result.ok, true);
  assert.equal(result.records[0].custom.mystery_probe, '<script>alert(1)</script>');
  assert.ok(result.warnings.some(warning => /unknown field/i.test(warning)));
});

test('CSV export neutralizes spreadsheet formulas while preserving the display value', () => {
  const csv = core.toCsv([{brand:'Demo Lab',model:' =HYPERLINK("https://invalid.example")',specs:{notes:'@SUM(1,1)'}}], ['brand','model','specs.notes']);
  assert.match(csv, /"' =HYPERLINK/);
  assert.match(csv, /"'@SUM\(1,1\)"/);
});

test('malformed CSV and duplicate IDs are rejected', () => {
  assert.throws(() => core.parseCsv('brand,model\n"unfinished,Unit'), /quote/i);
  const result = core.validateDataset({format:'ecu-atlas-dataset',schemaVersion:1,records:[
    {id:'same',brand:'A',model:'1'},{id:'same',brand:'B',model:'2'}
  ]});
  assert.equal(result.ok, false);
  assert.ok(result.errors.some(error => /duplicate id/i.test(error)));
});
test('CSV export includes retained custom fields when no column list is supplied', () => {
  const csv = core.toCsv([{brand:'Demo Lab',model:'Bench 1',specs:{can:true},custom:{mystery_voltage:'not documented'}}]);
  assert.match(csv,/custom\.mystery_voltage/);
  assert.match(csv,/"not documented"/);
});
test('CSV rejects conflicting aliases for the same semantic field', () => {
  const result = core.parseDataset('alias-conflict.csv', 'manufacturer,brand,model\nMaker A,Maker B,Unit 1');
  assert.equal(result.ok, false);
  assert.ok(result.errors.some(error => /conflicting aliases/i.test(error)));
});

test('every localized master header maps to exactly one canonical technical field', () => {
  const specs = Object.fromEntries(core.TECHNICAL_FIELDS.map((field,index)=>[field.labelPt,index+1]));
  const result = core.validateDataset({format:'ecu-atlas-dataset',schemaVersion:1,records:[{brand:'Synthetic',model:'Bench',specs}]});
  assert.equal(result.ok,true);
  assert.equal(Object.keys(result.records[0].specs).length,63);
});

test('import size limit rejects oversized file before parsing', () => {
  const result = core.parseDataset('too-large.json','x'.repeat(core.MAX_FILE_BYTES+1));
  assert.equal(result.ok,false);
  assert.match(result.errors[0],/5 MB/);
});

test('custom CSV columns containing dots are exported without path confusion', () => {
  const csv = core.toCsv([{brand:'Demo',model:'Bench',custom:{'probe.voltage':2.4}}]);
  assert.match(csv,/"custom\.probe\.voltage"/);
  assert.match(csv,/"2\.4"/);
});

function roundTripFixture() {
  return core.validateDataset({format:'ecu-atlas-dataset',schemaVersion:1,records:[{
    id:'roundtrip-01',brand:'Oficina Fictícia Ω',model:'Módulo, "A"\nLinha',status:'bench-only',
    notes:'Nota geral, "detalhe"\nsegunda linha',confidence:'synthetic fixture',source:'local fixture',
    price:{amount:1234.56,currency:'BRL',basis:'synthetic test'},
    specs:{can:true,lin:false,total_inputs:0,engine_type:'Motor 漢字, linha\n2',notes:'Obs técnica, "λ"\nlinha 2',extension_unknown:'ND'},
    custom:{'field.with.dot':'Valor α, "quoted"\nline','formula.text':'=SUM(1,1)'}
  }]});
}

test('default CSV export and reimport preserve semantic values across metadata, 63 specs, custom fields, Unicode, quotes, newlines, ND, booleans and numbers', () => {
  const original=roundTripFixture(); assert.equal(original.ok,true,original.errors.join('; '));
  const csv=core.toCsv(original.records);
  const imported=core.parseDataset('roundtrip.csv',csv);
  assert.equal(imported.ok,true,imported.errors.join('; '));
  const semantic=record=>({id:record.id,brand:record.brand,model:record.model,status:record.status,notes:record.notes,confidence:record.confidence,source:record.source,price:record.price,
    specs:Object.fromEntries(core.TECHNICAL_FIELDS.map(field=>[field.key,record.specs[field.key]??null])),custom:record.custom});
  assert.deepEqual(semantic(imported.records[0]),semantic(original.records[0]));
  assert.equal(imported.records[0].specs.can,true);
  assert.equal(imported.records[0].specs.lin,false);
  assert.equal(imported.records[0].specs.total_inputs,0);
  assert.equal(imported.records[0].specs.notes,'Obs técnica, "λ"\nlinha 2');
  assert.equal(imported.records[0].custom.extension_unknown,null);
  assert.equal(imported.records[0].custom['formula.text'],'=SUM(1,1)');
});

test('general notes metadata and technical Observações remain separate and deterministic', () => {
  const result=core.parseDataset('notes.csv','brand,model,meta.notes,specs.notes\nDemo,Unit,"general note","technical note"');
  assert.equal(result.ok,true,result.errors.join('; '));
  assert.equal(result.records[0].notes,'general note');
  assert.equal(result.records[0].specs.notes,'technical note');
  const masterHeading=core.parseDataset('master-observacoes.csv','Marca,Modelo,Observações\nDemo,Unit,"master technical observation"');
  assert.equal(masterHeading.ok,true,masterHeading.errors.join('; '));
  assert.equal(masterHeading.records[0].specs.notes,'master technical observation');
});

test('JSON aliases that converge to one technical field consolidate equal values and reject conflicts', () => {
  const equal=core.validateDataset({format:'ecu-atlas-dataset',schemaVersion:1,records:[{brand:'Demo',model:'Equal',specs:{can:true,CAN:'yes'}}]});
  assert.equal(equal.ok,true,equal.errors.join('; '));
  assert.equal(equal.records[0].specs.can,true);
  const conflict=core.validateDataset({format:'ecu-atlas-dataset',schemaVersion:1,records:[{brand:'Demo',model:'Conflict',specs:{can:true,CAN:false}}]});
  assert.equal(conflict.ok,false);
  assert.ok(conflict.errors.some(error=>/conflict.*can|can.*conflict/i.test(error)));
});

test('equivalent and conflicting CSV aliases resolve per record without silent overwrite', () => {
  const equal=core.parseDataset('same-alias.csv','brand,model,CAN,specs.can\nDemo,Equal,true,yes');
  assert.equal(equal.ok,true,equal.errors.join('; ')); assert.equal(equal.records[0].specs.can,true);
  const conflict=core.parseDataset('conflict-alias.csv','brand,model,CAN,specs.can\nDemo,Conflict,true,false');
  assert.equal(conflict.ok,false); assert.ok(conflict.errors.some(error=>/conflict.*can|can.*conflict/i.test(error)));
});

test('formula guard roundtrip removes only exporter-added prefix while preserving the formula text', () => {
  const original=roundTripFixture(); const csv=core.toCsv(original.records); const parsed=core.parseDataset('guard.csv',csv);
  assert.equal(parsed.records[0].custom['formula.text'],'=SUM(1,1)');
  assert.match(csv, /"'=SUM\(1,1\)"/);
});

test('price CSV roundtrip preserves currency, amount and basis; invalid currencies are rejected', () => {
  const result=core.validateDataset({format:'ecu-atlas-dataset',schemaVersion:1,records:[{id:'price-1',brand:'Demo',model:'USD',price:{amount:10.25,currency:'USD',basis:'as entered'}}]});
  assert.equal(result.ok,true,result.errors.join('; '));
  const imported=core.parseDataset('price.csv',core.toCsv(result.records));
  assert.equal(imported.ok,true,imported.errors.join('; '));
  assert.deepEqual(imported.records[0].price,{amount:10.25,currency:'USD',basis:'as entered'});
  const invalid=core.validateDataset({format:'ecu-atlas-dataset',schemaVersion:1,records:[{brand:'Demo',model:'Bad currency',price:{amount:10,currency:'usd'}}]});
  assert.equal(invalid.ok,false); assert.ok(invalid.errors.some(error=>/currency/i.test(error)));
});

test('invalid CSV type metadata is rejected with a useful diagnostic', () => {
  const result=core.parseDataset('bad-types.csv','brand,model,can,__ecu_atlas_types\nDemo,Unit,true,"{bad json"');
  assert.equal(result.ok,false); assert.ok(result.errors.some(error=>/type metadata|type map/i.test(error)));
});
