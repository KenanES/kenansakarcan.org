// Turns world-atlas shapes into ready-made SVG paths keyed by ISO country code.
import fs from 'node:fs'; import {createRequire} from 'node:module'; const require=createRequire(import.meta.url);
import * as tj from 'topojson-client'; import * as ts from 'topojson-simplify'; import * as d3 from 'd3-geo';
const list=require('world-countries'); const a2={}; list.forEach(c=>a2[c.ccn3]=c.cca2);
let topo=JSON.parse(fs.readFileSync(require.resolve('world-atlas/countries-50m.json')));
topo=ts.presimplify(topo); topo=ts.simplify(topo, ts.quantile(topo,+process.argv[3]||0.6));
const fc=tj.feature(topo,topo.objects.countries).features.filter(f=>f.id!=='010');
const miller=d3.geoProjection((x,y)=>[x,1.25*Math.log(Math.tan(Math.PI/4+0.4*y))]).rotate([-10,0]).precision(0);
const W=1000; miller.fitWidth(W,{type:'FeatureCollection',features:fc}); const path=d3.geoPath(miller).digits(1);
const b=path.bounds({type:'FeatureCollection',features:fc}); const t=miller.translate(); miller.translate([t[0]-b[0][0],t[1]-b[0][1]]);
const H=Math.ceil(b[1][1]-b[0][1]); const out={w:W,h:H,c:{}}, extra=[];
const byName={Kosovo:'XK'};
for(const f of fc){const d=path(f); const code=a2[f.id]||byName[f.properties.name]; if(!d) {if(code){const p=miller(d3.geoCentroid(f)); out.c[code]={x:+p[0].toFixed(1),y:+p[1].toFixed(1)};} continue;}
 if(!code){extra.push(d);console.log('no code',f.properties.name);continue;}
 const e=out.c[code]; if(e&&e.d){e.d+=d;continue;}
 const o={d}; if(path.area(f)<14){const p=path.centroid(f); o.x=+p[0].toFixed(1);o.y=+p[1].toFixed(1);} out.c[code]=o;}
for(const c of list){ if(!out.c[c.cca2]&&c.latlng&&c.cca2!=='AQ'){const p=miller([c.latlng[1],c.latlng[0]]); out.c[c.cca2]={x:+p[0].toFixed(1),y:+p[1].toFixed(1)};}}
out.o=extra.join(''); fs.writeFileSync(process.argv[2],JSON.stringify(out)); console.log(Object.keys(out.c).length,'countries',W+'x'+H,fs.statSync(process.argv[2]).size, 'SG',JSON.stringify(out.c.SG),'HK',JSON.stringify(out.c.HK).slice(0,60));
