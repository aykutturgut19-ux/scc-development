// Fully generated synthetic data; no Notion records or customer identifiers.
export const regions = ['Marmara','Ege','Akdeniz','İç Anadolu','Karadeniz','Doğu Anadolu','Güneydoğu Anadolu'];
export const factories = Array.from({length:74},(_,i)=>({
  id:`test-factory-${String(i+1).padStart(2,'0')}`,name:`Sentetik tesis ${String(i+1).padStart(2,'0')}`,
  region:regions[i%7],city:`Test ili ${i%12+1}`,capacityTonsPerYear:i%9===0?null:i===1?0:100000*(i%8+1)
}));
export const events = factories.flatMap((f,i)=>[
  {id:`visit-${i}`,kind:'visit',factoryId:f.id,status:i%2?'open':'completed',occurredOn:'2026-11-10',followUpOn:i%3?'2026-11-15':null},
  {id:`sample-${i}`,kind:'sample',factoryId:f.id,status:'open',occurredOn:'2026-11-12'},
  {id:`trial-${i}`,kind:'trial',factoryId:f.id,status:i%3?'completed':'open',occurredOn:'2026-11-14',outcome:i%3?(i%2?'success':'failure'):null}
]);
