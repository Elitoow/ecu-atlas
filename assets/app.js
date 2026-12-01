(() => {
  'use strict';
  const Core = window.ECUAtlasCore;
  const demoResult = Core.validateDataset(window.ECUAtlasDemo);
  if (!demoResult.ok) throw new Error(`Invalid bundled demonstration data: ${demoResult.errors.join('; ')}`);
  const demoRecords = demoResult.records;
  const state = { mode:'demo', imported:null, compare:[], budgetCurrency:'' };
  const $ = selector => document.querySelector(selector);
  const els = {
    mode:$('#datasetMode'), file:$('#datasetFile'), status:$('#importStatus'), summary:$('#datasetSummary'),
    cards:$('#cards'), counter:$('#counter'), visible:$('#visibleCount'), documented:$('#documentedCount'), unknown:$('#unknownCount'),
    heroCount:$('#heroCount'), heroMode:$('#heroMode'), brandSearch:$('#brandSearch'), textSearch:$('#textSearch'),
    featureField:$('#featureField'), featureState:$('#featureState'), cylinder:$('#cylinderFilter'), sort:$('#sort'),
    budget:$('#budget'), budgetLabel:$('#budgetLabel'), budgetCurrency:$('#budgetCurrency'), currencyNotice:$('#currencyNotice'), excludeUnpriced:$('#excludeUnpriced'),
    compareDock:$('#compareDock'), compareItems:$('#compareItems'), detailModal:$('#detailModal'), detailTitle:$('#detailTitle'), detailContent:$('#detailContent'),
    compareModal:$('#compareModal'), compareContent:$('#compareContent')
  };
  const activeRecords = () => state.mode === 'imported' && state.imported ? state.imported.records : demoRecords;
  const make = (tag, className, text) => {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined && text !== null) node.textContent = String(text);
    return node;
  };
  const stateLabel = value => ({present:'Present',absent:'Absent',unknown:'Not documented',documented:'Documented value'})[Core.classifyValue(value)];
  const displayValue = value => Core.classifyValue(value) === 'unknown' ? 'Not documented' : typeof value === 'boolean' ? (value ? 'Present' : 'Absent') : String(value);
  const documentedCount = record => Core.TECHNICAL_FIELDS.reduce((sum, field) => sum + (Core.classifyValue(record.specs[field.key]) === 'unknown' ? 0 : 1), 0);
  const priceText = record => record.price ? `${record.price.amount.toLocaleString(undefined,{minimumFractionDigits:2,maximumFractionDigits:2})} ${record.price.currency}` : 'Price not documented';
  const findRecord = id => activeRecords().find(record => record.id === id);

  function setStatus(message, kind='info') {
    els.status.textContent = message;
    els.status.dataset.kind = kind;
  }

  function initFeatureFields() {
    for (const field of Core.TECHNICAL_FIELDS) {
      const option = make('option','',`${field.label} / ${field.labelPt}`);
      option.value = field.key;
      els.featureField.append(option);
    }
  }

  function refreshDatasetControls() {
    const hasImported = Boolean(state.imported);
    els.mode.querySelector('option[value="imported"]').disabled = !hasImported;
    els.mode.value = state.mode;
    const records = activeRecords();
    const currencies=[...new Set(records.filter(record=>record.price&&Number.isFinite(record.price.amount)).map(record=>record.price.currency))].sort();
    const previousCurrency=state.budgetCurrency;
    els.budgetCurrency.replaceChildren();
    if(currencies.length>1){const option=make('option','','Choose a currency');option.value='';els.budgetCurrency.append(option);}
    if(!currencies.length){const option=make('option','','Unavailable');option.value='';els.budgetCurrency.append(option);}
    for(const currency of currencies){const option=make('option','',currency);option.value=currency;els.budgetCurrency.append(option);}
    if(currencies.length===1) state.budgetCurrency=currencies[0];
    else if(!currencies.includes(previousCurrency)) state.budgetCurrency='';
    els.budgetCurrency.value=state.budgetCurrency;
    const currencySelected=currencies.length===1||currencies.includes(els.budgetCurrency.value);
    const priced=currencies.length>0;
    els.budgetCurrency.disabled=currencies.length<=1;
    els.budget.disabled=!priced||!currencySelected;
    els.excludeUnpriced.disabled=!priced||!currencySelected;
    const currentBudget = Number(els.budget.value);
    els.budgetLabel.textContent = !priced?'Unavailable in demo':!currencySelected?'Choose currency':`${currentBudget.toLocaleString()} ${els.budgetCurrency.value}`;
    els.currencyNotice.textContent=currencies.length>1
      ?'Prices are grouped by currency when sorted. Choose a currency before budget filtering; other currencies are excluded while the budget is active. No conversion is performed.'
      :currencies.length===1
        ?`Budget filtering uses ${currencies[0]} only. No conversion is performed.`
        :'Budget filtering activates only for imported records with prices. Demo profiles have none.';
    if (state.mode === 'demo') {
      els.summary.textContent = '16 fictional profiles. No file is stored or sent.';
      els.heroCount.textContent = `${records.length} demo profiles`;
      els.heroMode.textContent = 'Synthetic demonstration data · no real products';
    } else {
      els.summary.textContent = `${state.imported.name} · held in memory for this tab only`;
      els.heroCount.textContent = `${records.length} imported profiles`;
      els.heroMode.textContent = 'Local dataset · not uploaded';
    }
  }

  function searchableText(record) {
    return [record.brand,record.model,record.status,record.notes,record.confidence,record.source,
      ...Object.entries(record.specs).flatMap(([key,value])=>[key,value]),
      ...Object.entries(record.custom).flatMap(([key,value])=>[key,value])].filter(value=>value!==undefined&&value!==null).join(' ').toLocaleLowerCase();
  }

  function filteredRecords() {
    const records = activeRecords();
    const makerQuery = els.brandSearch.value.trim().toLocaleLowerCase();
    const query = els.textSearch.value.trim().toLocaleLowerCase();
    const feature = els.featureField.value;
    const wantedState = els.featureState.value;
    const cylinderMin = Number(els.cylinder.value);
    const budget = Number(els.budget.value);
    const maxBudgetActive = !els.budget.disabled && budget < Number(els.budget.max);
    const filtered = records.filter(record => {
      if (makerQuery && !`${record.brand} ${record.model}`.toLocaleLowerCase().includes(makerQuery)) return false;
      if (query && !searchableText(record).includes(query)) return false;
      if (feature && wantedState !== 'any' && Core.classifyValue(record.specs[feature]) !== wantedState) return false;
      if (cylinderMin) {
        const limit = Number(record.specs.sequential_cylinder_limit);
        if (!Number.isFinite(limit) || limit < cylinderMin) return false;
      }
      if (maxBudgetActive) {
        const amount = record.price?.amount;
        if (Number.isFinite(amount) && record.price.currency !== els.budgetCurrency.value) return false;
        if (Number.isFinite(amount) && amount > budget) return false;
        if (!Number.isFinite(amount) && els.excludeUnpriced.checked) return false;
      }
      return true;
    });
    const sort = els.sort.value;
    filtered.sort((a,b) => {
      if (sort === 'documented') return documentedCount(b)-documentedCount(a) || a.brand.localeCompare(b.brand) || a.model.localeCompare(b.model);
      if (sort === 'price') {
        if(a.price&&b.price&&a.price.currency!==b.price.currency) return a.price.currency.localeCompare(b.price.currency)||a.brand.localeCompare(b.brand);
        return (a.price?.amount ?? Number.POSITIVE_INFINITY) - (b.price?.amount ?? Number.POSITIVE_INFINITY) || a.brand.localeCompare(b.brand) || a.model.localeCompare(b.model);
      }
      return a.brand.localeCompare(b.brand) || a.model.localeCompare(b.model);
    });
    return filtered;
  }

  function appendStateValue(parent, label, value) {
    const row = make('div','spec');
    row.append(make('small','',label));
    const line = make('div','specValue');
    const badge = make('span',`state ${Core.classifyValue(value)}`,stateLabel(value));
    line.append(badge);
    if (Core.classifyValue(value) !== 'unknown') line.append(make('b','',displayValue(value)));
    row.append(line);
    parent.append(row);
  }

  function renderCard(record) {
    const card = make('article','card');
    const rank = make('span','rank',`${documentedCount(record)} / 63 documented`);
    card.append(rank,make('span','status',record.status || 'unspecified'),make('h3','',record.model),make('div','brand',record.brand));
    const price = make('div',record.price ? 'price known' : 'price',priceText(record));
    card.append(price);
    const badges = make('div','badges');
    badges.append(make('span','badge demo','Dataset: '+(state.mode === 'demo' ? 'synthetic demo' : 'local import')));
    card.append(badges);
    const grid = make('div','specgrid');
    for (const key of ['sequential_cylinder_limit','total_inputs','total_outputs','can','integrated_wideband','dbw_etps']) {
      const field = Core.TECHNICAL_FIELDS.find(item=>item.key===key);
      appendStateValue(grid,field.label,record.specs[key]);
    }
    card.append(grid);
    card.append(make('p','reason',record.notes || 'No notes supplied. Unknown values remain not documented.'));
    const actions = make('div','cardActions');
    const detail = make('button','','Details'); detail.type='button'; detail.dataset.action='detail'; detail.dataset.id=record.id;
    const compare = make('button',state.compare.includes(record.id)?'compareOn':'',state.compare.includes(record.id)?'✓ Comparing':'+ Compare');
    compare.type='button'; compare.dataset.action='compare'; compare.dataset.id=record.id;
    actions.append(detail,compare); card.append(actions);
    return card;
  }

  function render() {
    refreshDatasetControls();
    const visible = filteredRecords();
    els.cards.replaceChildren(...visible.map(renderCard));
    els.counter.textContent = `${visible.length} of ${activeRecords().length} profiles`;
    els.visible.textContent = String(visible.length);
    const average = visible.length ? visible.reduce((sum,row)=>sum+documentedCount(row),0)/visible.length : 0;
    els.documented.textContent = visible.length ? `${average.toFixed(1)} / 63` : '—';
    els.unknown.textContent = visible.length ? `${(63-average).toFixed(1)} / 63` : '—';
    renderCompareDock();
  }

  function renderCompareDock() {
    els.compareItems.replaceChildren();
    for (const id of state.compare) {
      const record = findRecord(id);
      if (!record) continue;
      const pill = make('span','comparePill',`${record.brand} · ${record.model}`);
      const remove = make('button','','×'); remove.type='button'; remove.setAttribute('aria-label',`Remove ${record.model}`); remove.dataset.action='remove-compare'; remove.dataset.id=id;
      pill.append(remove); els.compareItems.append(pill);
    }
    els.compareDock.classList.toggle('show',state.compare.length>0);
  }

  function fieldLabel(key) { return Core.TECHNICAL_FIELDS.find(field=>field.key===key)?.label || key; }
  function renderDetail(record) {
    els.detailTitle.textContent = `${record.brand} · ${record.model}`;
    const wrapper = make('div','detailPanel');
    const facts = make('p','hint',`${documentedCount(record)} of 63 technical fields documented. “Not documented” does not mean absent.`);
    wrapper.append(facts);
    const list = make('div','detailList');
    appendStateValue(list,'Status',record.status);
    appendStateValue(list,'Price',record.price ? priceText(record) : null);
    for (const field of Core.TECHNICAL_FIELDS) appendStateValue(list,field.label,record.specs[field.key]);
    for (const [key,value] of Object.entries(record.custom)) appendStateValue(list,`Custom · ${key}`,value);
    wrapper.append(list);
    if (record.notes) wrapper.append(make('p','reason',record.notes));
    els.detailContent.replaceChildren(wrapper);
    els.detailModal.classList.add('show');
  }

  function renderComparison() {
    const records = state.compare.map(findRecord).filter(Boolean);
    if (records.length < 2) { setStatus('Select at least two profiles to compare.','warning'); return; }
    const tableWrap = make('div','compareTableWrap');
    const table = make('table','compareTable');
    const head = make('thead'); const headerRow = make('tr');
    headerRow.append(make('th','','Technical field'));
    for (const record of records) headerRow.append(make('th','',`${record.brand} · ${record.model}`));
    head.append(headerRow); table.append(head);
    const body = make('tbody');
    const rows = [
      ['brand',record=>record.brand],['model',record=>record.model],['status',record=>record.status],['price',record=>record.price?priceText(record):null],
      ...Core.TECHNICAL_FIELDS.map(field=>[field.key,record=>record.specs[field.key]])
    ];
    const customKeys = [...new Set(records.flatMap(record=>Object.keys(record.custom)))];
    for (const key of customKeys) rows.push([`custom:${key}`,record=>record.custom[key]]);
    for (const [key,getValue] of rows) {
      const row = make('tr'); row.append(make('td','',key.startsWith('custom:')?`Custom · ${key.slice(7)}`:fieldLabel(key)));
      for (const record of records) {
        const cell = make('td');
        const value = getValue(record);
        const status = make('span',`state ${Core.classifyValue(value)}`,stateLabel(value));
        cell.append(status);
        if (Core.classifyValue(value)!=='unknown') cell.append(document.createElement('br'),document.createTextNode(displayValue(value)));
        row.append(cell);
      }
      body.append(row);
    }
    table.append(body); tableWrap.append(table); els.compareContent.replaceChildren(make('p','hint','Prices are shown in each record’s original currency. Amounts are not converted or compared across currencies.'),tableWrap); els.compareModal.classList.add('show');
  }

  async function importSelectedFile(file) {
    if (!file) return;
    if (file.size > Core.MAX_FILE_BYTES) { setStatus('Import rejected: file exceeds the 5 MB limit. Active dataset was kept.','error'); return; }
    try {
      const result = Core.parseDataset(file.name,await file.text());
      if (!result.ok) { setStatus(`Import rejected: ${result.errors.join(' · ')} Active dataset was kept.`,'error'); return; }
      state.imported = {name:file.name,records:result.records};
      state.mode = 'imported'; state.compare = [];
      state.budgetCurrency='';
      els.budget.value = els.budget.max; els.excludeUnpriced.checked = false;
      const warning = result.warnings.length ? ` Warnings: ${result.warnings.join(' · ')}` : '';
      setStatus(`Imported ${result.records.length} local records. The file remains in memory in this tab.${warning}`,'success');
      render();
    } catch (error) {
      setStatus(`Import failed: ${error.message}. Active dataset was kept.`,'error');
    } finally { els.file.value=''; }
  }

  function toggleCompare(id) {
    if (state.compare.includes(id)) state.compare = state.compare.filter(item=>item!==id);
    else if (state.compare.length < 4) state.compare.push(id);
    else setStatus('Compare up to four profiles at a time.','warning');
    render();
  }

  function exportVisible() {
    const csv = Core.toCsv(filteredRecords());
    const url = URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}));
    const anchor = make('a'); anchor.href=url; anchor.download='ecu-atlas-results.csv'; anchor.click();
    setTimeout(()=>URL.revokeObjectURL(url),0);
    setStatus(`Exported ${filteredRecords().length} visible rows. Formula-leading cells are neutralized.`,'success');
  }

  function restoreDemo() {
    state.imported = null; state.mode = 'demo'; state.compare = []; state.budgetCurrency='';
    els.file.value=''; els.brandSearch.value=''; els.textSearch.value=''; els.featureField.value=''; els.featureState.value='any'; els.cylinder.value='0'; els.sort.value='brand'; els.budget.value=els.budget.max; els.excludeUnpriced.checked=false;
    setStatus('Synthetic demonstration data restored; imported records cleared from this tab.','success'); render();
  }

  initFeatureFields();
  els.mode.addEventListener('change',()=>{if(els.mode.value==='imported'&&state.imported){state.mode='imported';state.compare=[];render();}else{state.mode='demo';state.compare=[];render();}});
  els.file.addEventListener('change',event=>importSelectedFile(event.target.files?.[0]));
  els.budgetCurrency.addEventListener('change',()=>{state.budgetCurrency=els.budgetCurrency.value;render();});
  for (const control of [els.brandSearch,els.textSearch,els.featureField,els.featureState,els.cylinder,els.sort,els.budget,els.excludeUnpriced]) control.addEventListener('input',render),control.addEventListener('change',render);
  $('#resetFilters').addEventListener('click',()=>{els.brandSearch.value='';els.textSearch.value='';els.featureField.value='';els.featureState.value='any';els.cylinder.value='0';els.sort.value='brand';els.budget.value=els.budget.max;els.excludeUnpriced.checked=false;render();});
  $('#restoreDemo').addEventListener('click',restoreDemo);
  $('#exportCsv').addEventListener('click',exportVisible);
  $('#openCompare').addEventListener('click',renderComparison);
  $('#clearCompare').addEventListener('click',()=>{state.compare=[];render();});
  document.addEventListener('click',event=>{
    const action=event.target.closest('[data-action]');
    if(action){const record=findRecord(action.dataset.id);if(action.dataset.action==='detail'&&record)renderDetail(record);else if(action.dataset.action==='compare')toggleCompare(action.dataset.id);else if(action.dataset.action==='remove-compare')toggleCompare(action.dataset.id);}
    const close=event.target.closest('[data-close]'); if(close) $( `#${close.dataset.close}` ).classList.remove('show');
    if(event.target.classList.contains('modal')) event.target.classList.remove('show');
  });
  document.addEventListener('keydown',event=>{if(event.key==='Escape')document.querySelectorAll('.modal.show').forEach(modal=>modal.classList.remove('show'));});
  render();
})();
