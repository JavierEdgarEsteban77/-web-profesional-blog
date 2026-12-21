// Cloudflare Pages Function /functions/api/solar.js
export async function onRequestGet({request}) {
 const send=(obj,status=200)=>new Response(JSON.stringify(obj),{status,headers:{'content-type':'application/json; charset=utf-8','cache-control':'public, max-age=3600'}});
 try {const q=new URL(request.url).searchParams;const lat=Number(q.get('lat')),lon=Number(q.get('lon')),power=Number(q.get('power')),tilt=Number(q.get('tilt')),aspect=Number(q.get('aspect')),loss=Number(q.get('loss'));
 if([lat,lon,power,tilt,aspect,loss].some(v=>!Number.isFinite(v))||Math.abs(lat)>90||Math.abs(lon)>180||power<.1||power>10000||tilt<0||tilt>90||Math.abs(aspect)>180||loss<0||loss>50)return send({error:'Parámetros fuera de rango'},400);
 const url=new URL('https://re.jrc.ec.europa.eu/api/v5_3/PVcalc');for(const [k,v] of Object.entries({lat,lon,peakpower:power,loss,angle:tilt,aspect,outputformat:'json'}))url.searchParams.set(k,String(v));const response=await fetch(url.toString());if(!response.ok)return send({error:'PVGIS no dispone de datos para esta consulta'},502);const data=await response.json();const fixed=data?.outputs?.monthly?.fixed;if(!Array.isArray(fixed)||fixed.length!==12)return send({error:'PVGIS no devolvió 12 meses'},502);const months=fixed.map(m=>({h:Number(m['H(i)_m']),e:Number(m.E_m)}));if(months.some(m=>!Number.isFinite(m.h)||!Number.isFinite(m.e)))return send({error:'Valores solares incompletos'},502);return send({irr:months.reduce((s,m)=>s+m.h,0),energy:months.reduce((s,m)=>s+m.e,0),months});
 }catch{return send({error:'Servicio solar temporalmente no disponible'},502)}
}
