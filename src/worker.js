// Cloudflare Worker: API solar y activos estáticos.
const json = (value, status=200) => new Response(JSON.stringify(value), {
  status, headers: {'Content-Type':'application/json; charset=utf-8', 'Cache-Control':'no-store'}
});
async function solar(request) {
  const q = new URL(request.url).searchParams;
  const keys = ['lat','lon','power','tilt','aspect','loss'];
  if(keys.some(k => q.get(k) === null || q.get(k).trim() === '')) return json({error:'Faltan parámetros'},400);
  const [lat,lon,power,tilt,aspect,loss] = keys.map(k=>Number(q.get(k)));
  if (![lat,lon,power,tilt,aspect,loss].every(Number.isFinite) ||
      Math.abs(lat)>90 || Math.abs(lon)>180 || power<0.1 || power>10000 ||
      tilt<0 || tilt>90 || Math.abs(aspect)>180 || loss<0 || loss>50) {
    return json({error:'Parámetros fuera de rango'},400);
  }
  const url = new URL('https://re.jrc.ec.europa.eu/api/v5_3/PVcalc');
  for(const [k,v] of Object.entries({lat,lon,peakpower:power,loss,angle:tilt,aspect,outputformat:'json'}))
    url.searchParams.set(k,String(v));
  try {
    const response = await fetch(url.toString(), {headers:{'Accept':'application/json'}});
    if(!response.ok) return json({error:'PVGIS no pudo procesar la consulta (HTTP '+response.status+')'},502);
    const data = await response.json();
    const fixed = data?.outputs?.monthly?.fixed;
    if(!Array.isArray(fixed) || fixed.length!==12) return json({error:'PVGIS devolvió datos mensuales incompletos'},502);
    const months=fixed.map(m=>({h:Number(m['H(i)_m']),e:Number(m.E_m)}));
    if(months.some(m=>!Number.isFinite(m.h)||!Number.isFinite(m.e)))return json({error:'Valores solares incompletos'},502);
    return json({irr:months.reduce((a,m)=>a+m.h,0),energy:months.reduce((a,m)=>a+m.e,0),months});
 } catch(e) {
  console.error('Error al consultar PVGIS:', e);

  return json({
    error: 'No se ha podido completar la consulta solar.',
    code: 'PVGIS_UNAVAILABLE'
  }, 502);
}
}
export default {
  async fetch(request, env) {
    const url=new URL(request.url);
    if(url.pathname==='/api/solar') {
      if(request.method!=='GET')return json({error:'Método no permitido'},405);
      return solar(request);
    }
    if(url.pathname.startsWith('/api/'))return json({error:'API no encontrada'},404);
    return env.ASSETS.fetch(request);
  }
};
