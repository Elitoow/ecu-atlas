(function (root, factory) {
  const demo = factory();
  if (typeof module === 'object' && module.exports) module.exports = demo;
  root.ECUAtlasDemo = demo;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  const makers = ['Demo Maker A','Demo Maker B','Demo Maker C','Demo Maker D'];
  const records = [];
  for (let maker = 0; maker < makers.length; maker++) {
    for (let unit = 1; unit <= 4; unit++) {
      const n = maker * 4 + unit;
      records.push({
        id:`demo-${maker + 1}-${unit}`,
        brand:makers[maker],
        model:`Bench Profile ${String.fromCharCode(65 + maker)}-${String(unit).padStart(2,'0')}`,
        status:'synthetic demo',
        notes:'Fictional demonstration data only. This profile does not represent a commercial ECU or vehicle fitment.',
        specs:{
          engine_type:['illustrative bench profile','synthetic signal sandbox','fictional control profile','demo logic profile'][maker],
          sequential_cylinder_limit:[4,6,8,4][(maker + unit) % 4],
          total_inputs:4 + ((n * 3) % 11),
          total_outputs:3 + ((n * 5) % 13),
          hall_input:n % 2 === 0,
          vr_inductive_input:n % 3 !== 0,
          can:n % 4 < 2,
          integrated_wideband:n % 5 === 0,
          integrated_map:n % 3 === 1,
          dbw_etps:n % 4 === 0,
          display:n % 2 === 0 ? 'Illustrative panel value' : null,
          touchscreen:n % 6 === 0,
          logging_rate:n % 2 === 0 ? `${5 + n} demo samples/s` : null
        }
      });
    }
  }
  return Object.freeze({format:'ecu-atlas-dataset',schemaVersion:1,name:'Synthetic demonstration set',description:'Fictional values for UI demonstration only.',records});
});
