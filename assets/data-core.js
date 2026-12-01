(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.ECUAtlasCore = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const MAX_FILE_BYTES = 5 * 1024 * 1024;
  const MAX_RECORDS = 5000;
  const MAX_COLUMNS = 128;
  const MAX_TEXT_LENGTH = 2000;

  const fieldRows = [
    ['engine_type','Engine type','Tipo de motor'],
    ['sequential_cylinder_limit','Sequential fuel cylinder limit','Cilindros seq. máx.'],
    ['grouped_fuel_cylinder_limit','Grouped/semi-sequential fuel cylinder limit','Cilindros semi/agrup. máx.'],
    ['sequential_ignition_cylinder_limit','Sequential ignition cylinder limit','Cilindros ign. seq. máx.'],
    ['wasted_spark_cylinder_limit','Wasted-spark cylinder limit','Cilindros centelha perdida máx.'],
    ['rotor_limit','Rotor limit','Rotores máx.'],
    ['max_rpm','Maximum RPM','RPM máx.'],
    ['fuel_strategies','Fuel strategies','Estratégias de injeção'],
    ['ignition_strategies','Ignition strategies','Estratégias de ignição'],
    ['trigger_rotation','Trigger/rotation input','Trigger / rotação'],
    ['hall_input','Hall input','Hall'],
    ['vr_inductive_input','VR/inductive input','VR / indutivo'],
    ['phase_cam_inputs','Phase/cam inputs','Entradas de fase/cam'],
    ['total_inputs','Total inputs','Total de entradas'],
    ['configurable_inputs','Configurable inputs','Entradas configuráveis'],
    ['analog_inputs','Analog inputs','Entradas analógicas'],
    ['temperature_inputs','Temperature inputs','Entradas de temperatura'],
    ['digital_inputs','Digital inputs','Entradas digitais'],
    ['trigger_inputs','Trigger inputs','Entradas trigger'],
    ['speed_frequency_inputs','Speed/frequency inputs','Entradas velocidade/frequência'],
    ['knock_inputs','Knock inputs','Entradas knock'],
    ['egt_inputs','EGT inputs','Entradas EGT'],
    ['sent_inputs','SENT inputs','Entradas SENT'],
    ['total_outputs','Total outputs','Total de saídas'],
    ['injector_outputs','Injector outputs','Saídas de injetores'],
    ['injector_driver','Injector driver','Driver de injetores'],
    ['ignition_outputs','Ignition outputs','Saídas de ignição'],
    ['ignition_driver','Ignition driver','Driver de ignição'],
    ['auxiliary_outputs','Auxiliary outputs','Saídas auxiliares'],
    ['low_side_outputs','Low-side outputs','Saídas low-side'],
    ['high_side_outputs','High-side outputs','Saídas high-side'],
    ['h_bridge_motor','H-bridge/motor outputs','H-bridge / motor'],
    ['stepper_outputs','Stepper outputs','Saídas stepper'],
    ['dbw_etps','DBW/ETPS','DBW / ETPS'],
    ['vvt_controls','VVT/valve controls','VVT / comandos'],
    ['integrated_wideband','Integrated wideband','Wideband integrada'],
    ['integrated_map','Integrated MAP','MAP integrado'],
    ['integrated_baro','Integrated barometric sensor','Baro integrado'],
    ['can','CAN','CAN'],
    ['lin','LIN','LIN'],
    ['serial','Serial','Serial'],
    ['usb','USB','USB'],
    ['wifi','Wi-Fi','Wi-Fi'],
    ['bluetooth','Bluetooth','Bluetooth'],
    ['ethernet','Ethernet','Ethernet'],
    ['internal_datalogger','Internal datalogger','Datalogger interno'],
    ['logging_rate','Logging rate','Taxa de log'],
    ['display','Display','Display'],
    ['touchscreen','Touchscreen','Touchscreen'],
    ['boost_control','Boost control','Boost'],
    ['traction_control','Traction control','Tração'],
    ['launch_2step','Launch/2-step','Launch / 2-step'],
    ['anti_lag','Anti-lag','Anti-lag'],
    ['nitrous_control','Nitrous control','Nitro'],
    ['flex_fuel','Flex fuel','Flex Fuel'],
    ['transmission_control','Transmission control','Controle de câmbio'],
    ['air_conditioning','Air conditioning','Ar-condicionado'],
    ['fan_control','Cooling fan control','Eletroventilador'],
    ['connector','Connector','Conector'],
    ['dimensions','Dimensions','Dimensões'],
    ['weight','Weight','Peso'],
    ['ip_protection','Ingress protection','Proteção / IP'],
    ['notes','Technical notes','Observações']
  ];

  const TECHNICAL_FIELDS = fieldRows.map(([key, label, pt]) => ({
    key, label, labelPt: pt, aliases: [key, label, pt]
  }));
  const aliasKey = value => String(value).normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  const fieldAliases = new Map();
  for (const field of TECHNICAL_FIELDS) for (const alias of field.aliases) fieldAliases.set(aliasKey(alias), field.key);
  const setOwn = (object, key, value) => Object.defineProperty(object, key, { value, enumerable:true, configurable:true, writable:true });

  function classifyValue(value) {
    if (value === null || value === undefined) return 'unknown';
    if (typeof value === 'boolean') return value ? 'present' : 'absent';
    if (typeof value === 'number') return value === 0 ? 'absent' : value > 0 ? 'present' : 'documented';
    const text = String(value).trim();
    if (!text || /^(nd|n\/d|unknown|not documented|not specified|not indicated|não documentado|nao documentado|não indicado|nao indicado|—|–)$/i.test(text)) return 'unknown';
    if (/^(false|no|não|nao|absent|absente)$/i.test(text)) return 'absent';
    if (/^(true|yes|sim|present)$/i.test(text)) return 'present';
    if (/^-?\d+(?:[.,]\d+)?$/.test(text)) return Number(text.replace(',', '.')) === 0 ? 'absent' : 'present';
    return 'documented';
  }

  function normalizeScalar(value) {
    if (value === null || value === undefined) return null;
    if (typeof value === 'boolean' || typeof value === 'number') {
      if (typeof value === 'number' && !Number.isFinite(value)) throw new Error('must be a finite scalar value');
      return value;
    }
    if (typeof value !== 'string') throw new Error('must be a scalar value (text, number, boolean, or null)');
    if (value.length > MAX_TEXT_LENGTH) throw new Error(`text exceeds ${MAX_TEXT_LENGTH} characters`);
    const text = value.trim();
    const knowledge = classifyValue(text);
    if (knowledge === 'unknown') return null;
    if (knowledge === 'present' && /^(true|yes|sim|present)$/i.test(text)) return true;
    if (knowledge === 'absent' && /^(false|no|não|nao|absent|absente)$/i.test(text)) return false;
    if (/^-?\d+(?:[.,]\d+)?$/.test(text)) return Number(text.replace(',', '.'));
    return value;
  }

  function equivalentScalar(left, right) {
    try { return Object.is(normalizeScalar(left), normalizeScalar(right)); }
    catch { return false; }
  }

  function addUniqueValue(target, aliases, key, value, label, errors, row) {
    const normalized = normalizeScalar(value);
    if (aliases.has(key)) {
      const previous = aliases.get(key);
      if (!Object.is(previous.value, normalized)) errors.push(`record ${row}: conflicting values for ${label} (${previous.name} and ${label})`);
      return;
    }
    aliases.set(key, {name:label,value:normalized});
    setOwn(target,key,normalized);
  }

  function parseCsv(text) {
    if (typeof text !== 'string') throw new Error('CSV content must be text');
    if (new TextEncoder().encode(text).length > MAX_FILE_BYTES) throw new Error('file exceeds the 5 MB import limit');
    text = text.replace(/^\uFEFF/, '');
    let delimiter = ',';
    let inQuotes = false;
    const counts = { ',': 0, ';': 0, '\t': 0 };
    for (let i = 0; i < text.length && text[i] !== '\n' && text[i] !== '\r'; i++) {
      if (text[i] === '"') {
        if (inQuotes && text[i + 1] === '"') i++;
        else inQuotes = !inQuotes;
      } else if (!inQuotes && Object.prototype.hasOwnProperty.call(counts, text[i])) counts[text[i]]++;
    }
    delimiter = Object.entries(counts).sort((a, b) => b[1] - a[1])[0][0];
    const rows = [];
    let row = [], cell = '', quoted = false;
    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      if (quoted) {
        if (ch === '"' && text[i + 1] === '"') { cell += '"'; i++; }
        else if (ch === '"') quoted = false;
        else cell += ch === '\r' && text[i + 1] === '\n' ? (i++, '\n') : ch;
      } else if (ch === '"') {
        if (cell.length) throw new Error('CSV contains a quote inside an unquoted field');
        quoted = true;
      } else if (ch === delimiter) {
        row.push(cell); cell = '';
      } else if (ch === '\n' || ch === '\r') {
        if (ch === '\r' && text[i + 1] === '\n') i++;
        row.push(cell); cell = '';
        if (row.some(item => item.trim() !== '')) rows.push(row);
        row = [];
        if (rows.length > MAX_RECORDS + 1) throw new Error(`CSV exceeds ${MAX_RECORDS} data rows`);
      } else cell += ch;
    }
    if (quoted) throw new Error('CSV has an unclosed quote');
    row.push(cell);
    if (row.some(item => item.trim() !== '')) rows.push(row);
    if (!rows.length) throw new Error('CSV has no header row');
    if (rows[0].length > MAX_COLUMNS) throw new Error(`CSV exceeds ${MAX_COLUMNS} columns`);
    return rows;
  }

  function validateDataset(input) {
    const errors = [], warnings = [], records = [];
    if (!input || typeof input !== 'object' || Array.isArray(input)) return { ok:false, errors:['Dataset must be an object'], warnings, records };
    if (input.format !== 'ecu-atlas-dataset') errors.push('format must be "ecu-atlas-dataset"');
    if (input.schemaVersion !== 1) errors.push('schemaVersion must be 1');
    if (!Array.isArray(input.records)) errors.push('records must be an array');
    if (errors.length) return { ok:false, errors, warnings, records };
    if (input.records.length < 1) errors.push('dataset must contain at least one record');
    if (input.records.length > MAX_RECORDS) errors.push(`dataset exceeds ${MAX_RECORDS} records`);
    const seenIds = new Set(), seenNames = new Set();
    const knownMeta = new Set(['id','brand','manufacturer','model','status','price','notes','confidence','source','specs','custom']);
    const knownTop = new Set(['format','schemaVersion','records','name','description']);
    Object.keys(input).filter(key => !knownTop.has(key)).forEach(key => warnings.push(`Unknown dataset field ignored: ${key}`));
    input.records.forEach((raw, index) => {
      const row = index + 1;
      if (!raw || typeof raw !== 'object' || Array.isArray(raw)) { errors.push(`record ${row} must be an object`); return; }
      const brand = raw.brand ?? raw.manufacturer;
      if (raw.brand !== undefined && raw.manufacturer !== undefined && String(raw.brand).trim() !== String(raw.manufacturer).trim()) {
        errors.push(`record ${row}: conflicting values for brand aliases brand and manufacturer`);
      }
      const model = raw.model;
      if (typeof brand !== 'string' || !brand.trim()) errors.push(`record ${row}: brand is required as text`);
      if (typeof model !== 'string' || !model.trim()) errors.push(`record ${row}: model is required as text`);
      const brandText = typeof brand === 'string' ? brand.trim() : '';
      const modelText = typeof model === 'string' ? model.trim() : '';
      const identityValid = brandText.length > 0 && modelText.length > 0 && brandText.length <= 120 && modelText.length <= 120;
      if ((brandText.length > 120 || modelText.length > 120)) errors.push(`record ${row}: brand and model must be 120 characters or fewer`);
      if (identityValid) {
        const key = `${brandText.normalize('NFKC').toLocaleLowerCase()}\u0000${modelText.normalize('NFKC').toLocaleLowerCase()}`;
        if (seenNames.has(key)) errors.push(`duplicate brand/model at record ${row}: ${brandText} / ${modelText}`);
        seenNames.add(key);
      }
      let id = raw.id;
      if (id !== undefined && (typeof id !== 'string' || !/^[A-Za-z0-9._-]{1,64}$/.test(id))) errors.push(`record ${row}: id must use 1–64 letters, digits, dot, underscore or hyphen`);
      if (typeof id !== 'string' || !id) id = `import-${row}`;
      if (seenIds.has(id)) errors.push(`duplicate ID at record ${row}: ${id}`);
      seenIds.add(id);
      const status = raw.status === undefined ? 'unspecified' : raw.status;
      if (typeof status !== 'string' || status.length > 40) errors.push(`record ${row}: status must be text up to 40 characters`);
      const normalized = { id, brand:brandText, model:modelText, status:typeof status === 'string' ? status.trim() : 'invalid', specs:{}, custom:{} };
      for (const meta of ['notes','confidence','source']) {
        if (raw[meta] !== undefined) {
          try { normalized[meta] = normalizeScalar(raw[meta]); }
          catch (e) { errors.push(`record ${row}: ${meta} ${e.message}`); }
        }
      }
      if (raw.price !== undefined && raw.price !== null) {
        if (!raw.price || typeof raw.price !== 'object' || Array.isArray(raw.price)) errors.push(`record ${row}: price must be an object`);
        else {
          const amount = raw.price.amount;
          if (typeof amount !== 'number' || !Number.isFinite(amount) || amount < 0) errors.push(`record ${row}: price.amount must be a finite non-negative number`);
          const currency = raw.price.currency === undefined ? 'BRL' : raw.price.currency;
          if (typeof currency !== 'string' || !/^[A-Z]{3}$/.test(currency)) errors.push(`record ${row}: price.currency must be a 3-letter uppercase code`);
          if (raw.price.basis !== undefined && (typeof raw.price.basis !== 'string' || raw.price.basis.length > 120)) errors.push(`record ${row}: price.basis must be text up to 120 characters`);
          if (typeof amount === 'number' && Number.isFinite(amount) && amount >= 0 && typeof currency === 'string' && /^[A-Z]{3}$/.test(currency)) normalized.price = { amount, currency, basis:raw.price.basis || '' };
        }
      }
      const specs = raw.specs === undefined ? {} : raw.specs;
      const seenSpecs = new Map(), seenCustom = new Map();
      const mergeCustom = (name,value,origin) => {
        let scalar;
        try { scalar=normalizeScalar(value); }
        catch (e) { errors.push(`record ${row}: custom field ${name} ${e.message}`); return; }
        const key=aliasKey(name);
        if(seenCustom.has(key)){
          const previous=seenCustom.get(key);
          if(!Object.is(previous.value,scalar)) errors.push(`record ${row}: conflicting custom aliases ${previous.name} and ${name}`);
          return;
        }
        seenCustom.set(key,{name,value:scalar});setOwn(normalized.custom,name,scalar);
        if(origin==='specs') warnings.push(`Unknown field retained as custom data: ${name}`);
        else if(origin==='record') warnings.push(`Unknown record field retained as custom data: ${name}`);
      };
      if (!specs || typeof specs !== 'object' || Array.isArray(specs)) errors.push(`record ${row}: specs must be an object`);
      else for (const [name, value] of Object.entries(specs)) {
        const canonical = fieldAliases.get(aliasKey(name));
        if (!canonical) { mergeCustom(name,value,'specs'); continue; }
        try {
          const scalar=normalizeScalar(value);
          if(seenSpecs.has(canonical)){
            const previous=seenSpecs.get(canonical);
            if(!Object.is(previous.value,scalar)) errors.push(`record ${row}: conflicting aliases for technical field ${canonical} (${previous.name} and ${name})`);
          }else{seenSpecs.set(canonical,{name,value:scalar});setOwn(normalized.specs,canonical,scalar);}
        } catch (e) { errors.push(`record ${row}: field ${name} ${e.message}`); }
      }
      const custom = raw.custom === undefined ? {} : raw.custom;
      if (!custom || typeof custom !== 'object' || Array.isArray(custom)) errors.push(`record ${row}: custom must be an object`);
      else for (const [name, value] of Object.entries(custom)) {
        mergeCustom(name,value,'custom');
      }
      for (const key of Object.keys(raw)) if (!knownMeta.has(key)) {
        if(fieldAliases.has(aliasKey(key))) errors.push(`record ${row}: technical field ${key} must be nested under specs`);
        else mergeCustom(key,raw[key],'record');
      }
      records.push(normalized);
    });
    return { ok:errors.length === 0, errors:[...new Set(errors)], warnings:[...new Set(warnings)], records:errors.length ? [] : records };
  }

  function parseDataset(fileName, text) {
    try {
      if (typeof text !== 'string') throw new Error('file content must be text');
      if (new TextEncoder().encode(text).length > MAX_FILE_BYTES) throw new Error('file exceeds the 5 MB import limit');
      const ext = String(fileName).toLowerCase().split('.').pop();
      if (ext === 'json') {
        let parsed;
        try { parsed = JSON.parse(text.replace(/^\uFEFF/, '')); }
        catch (e) { throw new Error(`invalid JSON: ${e.message}`); }
        return validateDataset(parsed);
      }
      if (ext !== 'csv') throw new Error('choose a .csv or .json file');
      const matrix = parseCsv(text);
      const headers = matrix[0].map(value => value.trim());
      if (new Set(headers.map(aliasKey)).size !== headers.length) throw new Error('CSV has duplicate header names');
      const records = [];
      const warnings = [];
      const metaAliases = new Map([
        ['id','id'],['brand','brand'],['manufacturer','brand'],['ecu manufacturer','brand'],['marca','brand'],
        ['model','model'],['ecu model','model'],['modelo','model'],['status','status'],['estado','status'],
        ['price amount','price_amount'],['price_amount','price_amount'],['preco','price_amount'],['preço','price_amount'],
        ['price currency','price_currency'],['price_currency','price_currency'],['currency','price_currency'],
        ['price basis','price_basis'],['price_basis','price_basis'],['notes','notes'],['observacoes','notes'],['observações','notes'],
        ['meta id','id'],['meta brand','brand'],['meta manufacturer','brand'],['meta model','model'],['meta status','status'],
        ['meta notes','notes'],['meta confidence','confidence'],['meta source','source'],
        ['confidence','confidence'],['confianca editorial','confidence'],['source','source'],['fonte','source']
      ]);
      metaAliases.delete('observacoes');
      metaAliases.delete('observações');
      const typeHeader = headers.findIndex(header => aliasKey(header) === aliasKey('__ecu_atlas_types'));
      const classifyHeader = header => {
        const raw=header.trim();
        if(aliasKey(raw)===aliasKey('__ecu_atlas_types')) return {kind:'types',semantic:'__types'};
        if(/^specs\./i.test(raw)){
          const suffix=raw.slice(raw.indexOf('.')+1),canonical=fieldAliases.get(aliasKey(suffix));
          return canonical?{kind:'spec',key:canonical,semantic:`spec:${canonical}`}:{kind:'custom',key:suffix,semantic:`custom:${aliasKey(suffix)}`,unknownSpec:true};
        }
        if(/^custom\./i.test(raw)){
          const suffix=raw.slice(raw.indexOf('.')+1);
          return {kind:'custom',key:suffix,semantic:`custom:${aliasKey(suffix)}`};
        }
        const normalized=aliasKey(raw);
        if(/^meta\./i.test(raw)){
          const name=aliasKey(raw.slice(raw.indexOf('.')+1));
          const meta=metaAliases.get(name);
          return meta?{kind:'meta',key:meta,semantic:`meta:${meta}`}:{kind:'custom',key:raw.slice(raw.indexOf('.')+1),semantic:`custom:${aliasKey(raw.slice(raw.indexOf('.')+1))}`};
        }
        if(normalized==='notes') return {kind:'meta',key:'notes',semantic:'meta:notes'};
        const meta=metaAliases.get(normalized);
        if(meta) return {kind:'meta',key:meta,semantic:`meta:${meta}`};
        const field=fieldAliases.get(normalized);
        if(field) return {kind:'spec',key:field,semantic:`spec:${field}`};
        return {kind:'custom',key:raw,semantic:`custom:${normalized}`};
      };
      const columns=headers.map(classifyHeader);
      if(columns.filter(column=>column.kind==='types').length>1) throw new Error('CSV has duplicate type metadata columns');
      const metaTypeKinds=new Set(['null','string','number','boolean']);
      const decodeCell=(header,value,typeMap,row)=>{
        if(!typeMap) return value;
        const descriptor=typeMap[header];
        if(!descriptor) throw new Error(`CSV row ${row}: type metadata is missing for column ${header}`);
        if(!descriptor||typeof descriptor!=='object'||Array.isArray(descriptor)||!metaTypeKinds.has(descriptor.type)||Object.keys(descriptor).some(key=>!['type','formulaGuard'].includes(key))||(descriptor.formulaGuard!==undefined&&typeof descriptor.formulaGuard!=='boolean')) throw new Error(`CSV row ${row}: invalid type metadata for column ${header}`);
        let decoded=value;
        if(descriptor.formulaGuard){
          if(!/^'[\u0000-\u0020]*[=+\-@]/.test(decoded)) throw new Error(`CSV row ${row}: formula guard metadata does not match column ${header}`);
          decoded=decoded.slice(1);
        }
        if(descriptor.type==='null'){
          if(decoded!=='') throw new Error(`CSV row ${row}: null type metadata conflicts with column ${header}`);
          return null;
        }
        if(descriptor.type==='string') return decoded;
        if(descriptor.type==='boolean'){
          if(decoded==='true') return true;
          if(decoded==='false') return false;
          throw new Error(`CSV row ${row}: boolean type metadata is invalid for column ${header}`);
        }
        if(!decoded.trim()) throw new Error(`CSV row ${row}: number type metadata is empty for column ${header}`);
        const number=Number(decoded);
        if(!Number.isFinite(number)) throw new Error(`CSV row ${row}: number type metadata is invalid for column ${header}`);
        return number;
      };
      const mergeValue=(seen,key,value,label,row)=>{
        let normalized;
        try{normalized=normalizeScalar(value)}catch(error){throw new Error(`CSV row ${row}: ${label} ${error.message}`)}
        if(seen.has(key)){
          if(!Object.is(seen.get(key).value,normalized)) throw new Error(`CSV row ${row}: conflicting aliases for ${label} (${seen.get(key).header} and ${seen.get(key).header2 || label})`);
          return false;
        }
        seen.set(key,{value:normalized,header:label});
        return true;
      };
      for (let i = 1; i < matrix.length; i++) {
        const cells = matrix[i];
        if (cells.length !== headers.length) throw new Error(`CSV row ${i + 1} has ${cells.length} cells; expected ${headers.length}`);
        const record = { specs:Object.create(null), custom:Object.create(null) };
        const seen=new Map(),customSeen=new Map();let typeMap=null,priceAmount,priceCurrency,priceBasis;
        if(typeHeader>=0&&cells[typeHeader].trim()){
          try{typeMap=JSON.parse(cells[typeHeader])}catch{throw new Error(`CSV row ${i+1}: invalid type metadata JSON`)}
          if(!typeMap||typeof typeMap!=='object'||Array.isArray(typeMap)) throw new Error(`CSV row ${i+1}: type metadata must be an object`);
          for(const name of Object.keys(typeMap)) if(!headers.includes(name)||columns[headers.indexOf(name)].kind==='types') throw new Error(`CSV row ${i+1}: type metadata references an unknown column ${name}`);
        }
        for (let c = 0; c < headers.length; c++) {
          const header=headers[c],column=columns[c];if(column.kind==='types')continue;
          const value=decodeCell(header,cells[c],typeMap,i+1);
          if(column.kind==='meta'){
            if(column.key==='price_amount'){
              const amount=value===null||value===''?null:typeof value==='number'?value:Number(String(value).replace(',','.'));
              if(amount!==null&&!Number.isFinite(amount)) throw new Error(`CSV row ${i+1}: price amount must be a number`);
              if(mergeValue(seen,'price_amount',amount,header,i+1)) priceAmount=amount;
            }else if(column.key==='price_currency'){
              if(mergeValue(seen,'price_currency',value,header,i+1)) priceCurrency=value===null?null:String(value).trim();
            }else if(column.key==='price_basis'){
              if(mergeValue(seen,'price_basis',value,header,i+1)) priceBasis=value;
            }else if(mergeValue(seen,`meta:${column.key}`,value,header,i+1)) setOwn(record,column.key,value);
          }else if(column.kind==='spec'){
            if(mergeValue(seen,column.semantic,value,header,i+1)) setOwn(record.specs,column.key,value);
          }else{
            const normalizedName=aliasKey(column.key);let scalar;
            try{scalar=normalizeScalar(value)}catch(error){throw new Error(`CSV row ${i+1}: custom field ${column.key} ${error.message}`)}
            if(customSeen.has(normalizedName)){
              if(!Object.is(customSeen.get(normalizedName).value,scalar)) throw new Error(`CSV row ${i+1}: conflicting aliases for custom field ${column.key}`);
            }else{customSeen.set(normalizedName,{value:scalar});setOwn(record.custom,column.key,value);warnings.push(`Unknown column retained as custom data: ${header}`);}
          }
        }
        if(priceAmount!==undefined&&priceAmount!==null){record.price={amount:priceAmount,currency:priceCurrency===undefined||priceCurrency===null?'BRL':priceCurrency,basis:priceBasis===undefined||priceBasis===null?'':priceBasis};}
        else if((priceCurrency!==undefined&&priceCurrency!==null)||(priceBasis!==undefined&&priceBasis!==null)) throw new Error(`CSV row ${i+1}: price currency or basis requires price amount`);
        records.push(record);
      }
      const result = validateDataset({ format:'ecu-atlas-dataset', schemaVersion:1, records });
      result.warnings = [...new Set([...warnings, ...result.warnings])];
      return result;
    } catch (e) {
      return { ok:false, errors:[e.message], warnings:[], records:[] };
    }
  }

  function csvCell(value) {
    let text = value === null || value === undefined ? '' : String(value);
    if (/^[\u0000-\u0020]*[=+\-@]/.test(text)) text = `'${text}`;
    return `"${text.replace(/"/g, '""')}"`;
  }

  function toCsv(records, columns) {
    const list = Array.isArray(records) ? records : [];
    const customColumns = [...new Set(list.flatMap(record => Object.keys(record.custom || {})))].sort();
    const cols = columns || ['id','brand','model','status','meta.notes','confidence','source','price.amount','price.currency','price.basis', ...TECHNICAL_FIELDS.map(field => `specs.${field.key}`), ...customColumns.map(key => `custom.${key}`)];
    if(!Array.isArray(cols)||new Set(cols).size!==cols.length) throw new Error('CSV columns must be a unique array');
    if(cols.some(column=>aliasKey(column)===aliasKey('__ecu_atlas_types'))) throw new Error('CSV type metadata column is reserved');
    const read = (record, path) => {
      if (path.startsWith('custom.')) return record.custom && Object.prototype.hasOwnProperty.call(record.custom, path.slice(7)) ? record.custom[path.slice(7)] : undefined;
      if (path.startsWith('specs.')) return record.specs && Object.prototype.hasOwnProperty.call(record.specs, path.slice(6)) ? record.specs[path.slice(6)] : undefined;
      if (path.startsWith('meta.')) return Object.prototype.hasOwnProperty.call(record,path.slice(5)) ? record[path.slice(5)] : undefined;
      return path.split('.').reduce((value,key) => value && Object.prototype.hasOwnProperty.call(value,key) ? value[key] : undefined, record);
    };
    const typeHeader='__ecu_atlas_types';
    const lines = [[...cols,typeHeader].map(csvCell).join(',')];
    for (const record of list) {
      const typeMap=Object.create(null),values=cols.map(column=>{
        const value=read(record,column),text=value===null||value===undefined?'':String(value),formulaGuard=/^[\u0000-\u0020]*[=+\-@]/.test(text);
        setOwn(typeMap,column,{type:value===null||value===undefined?'null':typeof value,...(formulaGuard?{formulaGuard:true}:{})});
        return csvCell(value);
      });
      values.push(csvCell(JSON.stringify(typeMap)));
      lines.push(values.join(','));
    }
    return lines.join('\r\n') + '\r\n';
  }

  return Object.freeze({ TECHNICAL_FIELDS, MAX_FILE_BYTES, MAX_RECORDS, parseCsv, parseDataset, validateDataset, classifyValue, toCsv });
});
