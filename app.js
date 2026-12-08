(function(){
var D = (typeof DATA !== 'undefined') ? DATA : window.DATA;
var TYPE_COLORS = {'中小件':'#2f6fed','大件':'#e8941a','冷链':'#14b8a6'};
var CTY_LABEL = {'DE':'德国','FR':'法国','NL':'荷兰','UK':'英国'};
var CTY_COLOR = {'DE':'#5b8def','FR':'#ef4444','NL':'#10b981','UK':'#8b5cf6'};
var CODE_ORDER = {
 'C0000001659':1,'C0000001703':2,'C0000001493':3,'C0000001630':4,
 'C0000000012':5,'C0000001705':6,'C0000001697':7,'C0000001340':8,'C0020000085':9,'C1020000023':10,
 'C0000001704':11,'C0020000017':12,'C1020000031':13,'C0000001696':14,'C0000001719':15,
 'C0020000064':16,'C0020000066':17,'C0020000065':18,
 'C0000001689':19,'C0000001692':20,'C0000001702':21,'C1020000012':22,'C0020000072':23
};
var WH_BLOCKS = [
 {cty:'UK', t:'英国', en:'United Kingdom', locs:[
   {t:'Luton', en:'Luton', match:function(w){return w.country==='UK';}, solo:true}
 ]},
 {cty:'NL', t:'荷兰+比利时', en:'Netherlands · Belgium', locs:[
   {t:'Rotterdam', en:'Rotterdam', match:function(w){return w.country==='NL' && w.nm.indexOf('ANR')<0;}},
   {t:'BE', en:'BE', match:function(w){return w.country==='NL' && w.nm.indexOf('ANR')>=0;}}
 ]},
 {cty:'DE', t:'德国', en:'Germany', locs:[
   {t:'Oberhausen', en:'Oberhausen', match:function(w){return w.country==='DE' && w.nm.indexOf('DUI')>=0;}},
   {t:'Berlin', en:'Berlin', match:function(w){return w.country==='DE' && w.nm.indexOf('BER')>=0;}}
 ]},
 {cty:'FR', t:'法国', en:'France', locs:[
   {t:'Paris', en:'Paris', match:function(w){return w.country==='FR' && w.nm.indexOf('CDG')>=0;}},
   {t:'Lyon', en:'Lyon', match:function(w){return w.country==='FR' && w.nm.indexOf('LYS')>=0;}}
 ]}
];
var HIDDEN_CODES = {'C1020000031':1};


function fmt(n){ return n==null ? '—' : (Math.abs(n)>=10000 ? (n/10000).toFixed(1)+'万' : String(n)); }
function fmtFull(n){ return n==null ? '—' : n.toLocaleString('en-US'); }
function achClass(a){ if(a==null) return 'heat-none'; if(a<60) return 'heat-lo'; if(a<90) return 'heat-mid'; if(a<=110) return 'heat-ok'; return 'heat-hi'; }
function achText(a){ return a==null ? '—' : a.toFixed(1)+'%'; }
function th(zh,en){ return '<span class="zh">'+zh+'</span><span class="en">'+en+'</span>'; }
function totRow(h, label, acOnly, colspan){
  var s='<tr class="tot-row"><td'+(colspan>1?' colspan="'+colspan+'"':'')+'>'+label+'</td>';
  h.W.forEach(function(w){ var d=h.T[w.key]; s+='<td class="ach '+achClass(d.ach)+'">'+achText(d.ach)+'</td>'; });
  if(acOnly){ s+='<td>'+fmtFull(h.lastT.ac)+'</td>'; }
  else { s+='<td>'+fmtFull(h.lastT.fc)+'</td><td>'+fmtFull(h.lastT.ac)+'</td>'; }
  return s+'</tr>';
}

function subtotalOf(rows, h){
  var ws={}, lastAc=0, lastFc=0;
  h.W.forEach(function(wk){
    var fc=0, ac=0;
    rows.forEach(function(r){ var d=r.weeks[wk.key]; if(d){ fc+=(d.fc||0); ac+=(d.ac||0); } });
    ws[wk.key]={fc:fc, ac:ac, ach:(fc>0? Math.round(ac/fc*1000)/10 : null)};
  });
  rows.forEach(function(r){ var d=r.weeks[h.lastK]; if(d){ lastAc+=(d.ac||0); lastFc+=(d.fc||0); } });
  return {weeks:ws, lastAc:lastAc, lastFc:lastFc};
}
function subRowHtml(label, sub, h, cls){
  var s='<tr class="'+cls+'"><td colspan="4">'+label+'</td>';
  h.W.forEach(function(wk){ var d=sub.weeks[wk.key]; s+='<td class="ach '+achClass(d.ach)+'">'+achText(d.ach)+'</td>'; });
  s+='<td>'+fmtFull(sub.lastFc)+'</td><td>'+fmtFull(sub.lastAc)+'</td></tr>';
  return s;
}
function dimHead(dim){
  var W=dim.weeks, lastWk=W[W.length-1], lastK=lastWk.key, T=dim.totals;
  return {W:W,lastWk:lastWk,lastK:lastK,T:T,lastT:T[lastK]};
}
function kpiHtml(h, prefix){
  var achCls=h.lastT.ach>=95?'good':(h.lastT.ach>=85?'warn':'bad');
  function cw(lab,val,cls,sub){ return '<div class="card"><div class="lab">'+lab+'</div><div class="val '+(cls||'')+'">'+val+'</div>'+(sub?'<div class="sub2">'+sub+'</div>':'')+'</div>'; }
  return cw(h.lastWk.label+' 预测<span class="en">Forecast</span>', fmtFull(h.lastT.fc),'', h.lastWk.range) +
    cw(h.lastWk.label+' 实际<span class="en">Actual</span>', fmtFull(h.lastT.ac),'', h.lastWk.range) +
    cw(h.lastWk.label+' 达成率<span class="en">Achievement</span>', h.lastT.ach.toFixed(1)+'%', achCls, h.lastT.ach>=100?'已达标':('差 '+Math.round((100-h.lastT.ach)/100*h.lastT.fc)+' 单达 100%'));
}
function trendChart(elId, h){
  var el=document.getElementById(elId); if(!el) return;
  var W=h.W;
  var Wv=960, H=220, m={t:20,r:44,b:34,l:56};
  var iw=Wv-m.l-m.r, ih=H-m.t-m.b;
  var maxV=0; W.forEach(function(w){ maxV=Math.max(maxV,h.T[w.key].fc, h.T[w.key].ac); });
  maxV=Math.ceil(maxV/100000)*100000;
  var n=W.length, gw=iw/n, bw=gw*0.28;
  var s='<svg width="100%" viewBox="0 0 '+Wv+' '+H+'" preserveAspectRatio="xMidYMid meet">';
  for(var i=0;i<=4;i++){
    var v=maxV*i/4, y=m.t+ih-ih*i/4;
    s+='<line class="grid" x1="'+m.l+'" y1="'+y+'" x2="'+(m.l+iw)+'" y2="'+y+'"/>';
    s+='<text class="axis" x="'+(m.l-6)+'" y="'+(y+3)+'" text-anchor="end">'+fmt(v)+'</text>';
  }
  W.forEach(function(w,i){
    var t=h.T[w.key], x0=m.l+gw*i+gw/2;
    var h1=ih*t.fc/maxV, h2=ih*t.ac/maxV;
    s+='<rect class="bar-fc" x="'+(x0-bw-2)+'" y="'+(m.t+ih-h1)+'" width="'+bw+'" height="'+h1+'" rx="3"/>';
    s+='<rect class="bar-ac" x="'+(x0+2)+'" y="'+(m.t+ih-h2)+'" width="'+bw+'" height="'+h2+'" rx="3"/>';
    s+='<text class="axis" x="'+x0+'" y="'+(m.t+ih+16)+'" text-anchor="middle">'+w.label+'</text>';
    s+='<text class="axis" x="'+x0+'" y="'+(m.t+ih+28)+'" text-anchor="middle">'+w.range+'</text>';
    if(t.ach!=null){
      var ay=m.t+ih*(1-(t.ach-60)/60); if(ay<m.t)ay=m.t;
      s+='<circle class="dot" cx="'+x0+'" cy="'+ay+'" r="4"/>';
      s+='<text class="lbl" x="'+x0+'" y="'+(ay-8)+'" text-anchor="middle" fill="#18a058">'+t.ach+'%</text>';
    }
  });
  s+='</svg>';
  el.innerHTML=s;
}
function lineChart(elId, h, series, yMin, yMax){
  var el=document.getElementById(elId); if(!el) return;
  var W=h.W;
  var Wv=960, Hv=210, m={t:16,r:150,b:34,l:46};
  var iw=Wv-m.l-m.r, ih=Hv-m.t-m.b;
  var s='<svg width="100%" viewBox="0 0 '+Wv+' '+Hv+'" preserveAspectRatio="xMidYMid meet">';
  for(var i=0;i<=4;i++){
    var v=yMin+(yMax-yMin)*i/4, y=m.t+ih-ih*i/4;
    s+='<line class="grid" x1="'+m.l+'" y1="'+y+'" x2="'+(m.l+iw)+'" y2="'+y+'"/>';
    s+='<text class="axis" x="'+(m.l-6)+'" y="'+(y+3)+'" text-anchor="end">'+v.toFixed(0)+'%</text>';
  }
  var y100=m.t+ih*(1-(100-yMin)/(yMax-yMin));
  s+='<line x1="'+m.l+'" y1="'+y100+'" x2="'+(m.l+iw)+'" y2="'+y100+'" stroke="#d03050" stroke-dasharray="4 3" stroke-width="1.5"/>';
  var gw=iw/(W.length-1 || 1);
  W.forEach(function(w,i){
    var x=m.l+gw*i;
    s+='<text class="axis" x="'+x+'" y="'+(m.t+ih+14)+'" text-anchor="middle">'+w.label+'</text>';
    s+='<text class="axis" x="'+x+'" y="'+(m.t+ih+26)+'" text-anchor="middle">'+w.range+'</text>';
  });
  series.forEach(function(sr,si){
    var pts=[];
    W.forEach(function(w,i){
      var v=sr.points[i]; if(v==null) return;
      var x=m.l+gw*i, y=m.t+ih*(1-(v-yMin)/(yMax-yMin));
      pts.push([x,y,v]);
    });
    var d='';
    for(var k=1;k<pts.length;k++){
      d+=(k===1?'M':'L')+pts[k-1][0].toFixed(1)+' '+pts[k-1][1].toFixed(1)+' L'+pts[k][0].toFixed(1)+' '+pts[k][1].toFixed(1)+' ';
    }
    s+='<path d="'+d+'" fill="none" stroke="'+sr.color+'" stroke-width="2"/>';
    pts.forEach(function(p){ s+='<circle cx="'+p[0]+'" cy="'+p[1]+'" r="3" fill="'+sr.color+'"/>'; });
    if(pts.length){ var lp=pts[pts.length-1]; s+='<text class="lbl" x="'+lp[0]+'" y="'+(lp[1]-7)+'" text-anchor="middle" fill="'+sr.color+'">'+lp[2]+'%</text>'; }
    var ly=m.t+8+si*18;
    s+='<rect x="'+(m.l+iw+12)+'" y="'+(ly-9)+'" width="10" height="10" rx="2" fill="'+sr.color+'"/>';
    s+='<text class="axis" x="'+(m.l+iw+28)+'" y="'+ly+'" fill="var(--text)">'+sr.name+'</text>';
  });
  s+='</svg>';
  el.innerHTML=s;
}
function wkTh(attr, w){
  return '<th'+(attr?' data-sk="'+attr+'"':'')+'>'+w.label+'<br><span class="thsub">'+w.range+' 达成 / Ach</span></th>';
}
function ctySection(dim, h){
  var rows=dim.countries.slice().sort(function(a,b){return b.weeks[h.lastK].ac-a.weeks[h.lastK].ac;});
  var s='<table><thead><tr><th>'+th('国家','Country')+'</th>';
  h.W.forEach(function(w){ s+=wkTh('', w); });
  s+='<th>'+h.lastWk.label+' 预测<span class="en">Forecast</span></th><th>'+h.lastWk.label+' 实际<span class="en">Actual</span></th></tr></thead><tbody>';
  s+=totRow(h, th('EU合计','EU Total'), false);
  rows.forEach(function(c){
    s+='<tr><td>'+(CTY_LABEL[c.country]||c.country)+' <span class="dim">'+c.country+'</span></td>';
    h.W.forEach(function(w){ var d=c.weeks[w.key]; s+='<td class="ach '+achClass(d.ach)+'">'+achText(d.ach)+'</td>'; });
    var lw=c.weeks[h.lastK];
    s+='<td>'+fmtFull(lw.fc)+'</td><td>'+fmtFull(lw.ac)+'</td></tr>';
  });
  s+='</tbody></table>';
  return s;
}
function typeSection(dim, h){
  var rows=dim.types.slice();
  var s='<table><thead><tr><th>'+th('条线','Line')+'</th>';
  h.W.forEach(function(w){ s+=wkTh('', w); });
  s+='<th>'+h.lastWk.label+' 预测<span class="en">Forecast</span></th><th>'+h.lastWk.label+' 实际<span class="en">Actual</span></th></tr></thead><tbody>';
  s+=totRow(h, th('EU合计','EU Total'), false);
  rows.forEach(function(t){
    s+='<tr><td><span class="badge" style="background:'+(TYPE_COLORS[t.jx]||'#888')+'1f;color:'+(TYPE_COLORS[t.jx]||'#888')+'">'+t.jx+'</span></td>';
    h.W.forEach(function(w){ var d=t.weeks[w.key]; s+='<td class="ach '+achClass(d.ach)+'">'+achText(d.ach)+'</td>'; });
    var lw=t.weeks[h.lastK];
    s+='<td>'+fmtFull(lw.fc)+'</td><td>'+fmtFull(lw.ac)+'</td></tr>';
  });
  s+='</tbody></table>';
  return s;
}
function whSection(dim, h, tableId){
  var sortKey='ord', sortDir=1, grpDir=1;
  function sortRows(arr){
    arr.sort(function(a,b){
      if(sortKey==='ord') return ((CODE_ORDER[a.code]||999)-(CODE_ORDER[b.code]||999))*sortDir;
      if(sortKey==='nm') return a.nm.localeCompare(b.nm)*sortDir;
      if(sortKey==='code') return (a.code||'').localeCompare(b.code||'')*sortDir;
      if(sortKey==='jx') return a.jx.localeCompare(b.jx)*sortDir;
      if(sortKey==='lastAc') return (a._lastAc-b._lastAc)*sortDir;
      var av=a.weeks[sortKey]?a.weeks[sortKey].ach:null, bv=b.weeks[sortKey]?b.weeks[sortKey].ach:null;
      if(av==null&&bv==null) return 0; if(av==null) return 1; if(bv==null) return -1; return (av-bv)*sortDir;
    });
    return arr;
  }
  function rowsOf(match){
    return sortRows(dim.warehouses.filter(function(w){ return match(w) && !HIDDEN_CODES[w.code]; }).map(function(w){ w._lastAc=w.weeks[h.lastK].ac||0; return w; }));
  }
  function render(){
    var s='<table class="wh-table"><thead><tr>';
    s+='<th data-sk="grp">'+th('国家','Country')+'</th><th data-sk="nm">'+th('仓库名称','Warehouse')+'</th><th data-sk="code">'+th('仓库编码','Code')+'</th><th data-sk="jx">'+th('条线','Line')+'</th>';
    h.W.forEach(function(w){ s+=wkTh(w.key, w); });
    s+='<th>'+h.lastWk.label+' 预测<span class="en">Forecast</span></th><th data-sk="lastAc">'+h.lastWk.label+' 实际<span class="en">Actual</span></th></tr></thead><tbody>';
    s+=totRow(h, th('EU合计','EU Total'), false, 4);
    var blocks = grpDir>0 ? WH_BLOCKS.slice() : WH_BLOCKS.slice().reverse();
    blocks.forEach(function(b){
      var ctyRows = dim.warehouses.filter(function(w){ return w.country===b.cty; });
      if(!ctyRows.length) return;
      s+=subRowHtml(th(b.t, b.en), subtotalOf(ctyRows,h), h, 'cty-row');
      b.locs.forEach(function(loc){
        var rs = rowsOf(loc.match);
        if(!rs.length) return;
        if(!loc.solo){
          s+=subRowHtml(th(loc.t+' 小计', loc.en+' Subtotal'), subtotalOf(dim.warehouses.filter(function(w){return loc.match(w);}),h), h, 'loc-row');
        }
        rs.forEach(function(w){
          s+='<tr><td>'+(CTY_LABEL[w.country]||w.country)+' <span class="dim">'+(w.country||'')+'</span></td>';
          s+='<td>'+w.nm+(w.nw?'<span class="tag-new">新 NEW</span>':'')+(w.mer?'<span class="tag-mer">预测含新仓</span>':'')+'</td>';
          s+='<td class="code">'+(w.code||'')+'</td>';
          s+='<td><span class="badge" style="background:'+(TYPE_COLORS[w.jx]||'#888')+'1f;color:'+(TYPE_COLORS[w.jx]||'#888')+'">'+(w.jx||'')+'</span></td>';
          h.W.forEach(function(wk){ var d=w.weeks[wk.key]; s+='<td class="ach '+achClass(d.ach)+'">'+achText(d.ach)+'</td>'; });
          s+='<td>'+fmtFull(w.weeks[h.lastK]?(w.weeks[h.lastK].fc||0):0)+'</td><td>'+fmtFull(w._lastAc)+'</td></tr>';
        });
      });
    });
    s+='</tbody></table>';
    var el=document.getElementById(tableId);
    el.innerHTML=s;
    el.querySelectorAll('th[data-sk]').forEach(function(thEl){
      var sk=thEl.getAttribute('data-sk');
      if(sk==='grp'){ if(sortKey==='ord') thEl.classList.add('th-sort'); }
      else if(sk===sortKey) thEl.classList.add('th-sort');
      thEl.onclick=function(){
        if(sk==='grp'){ grpDir=-grpDir; }
        else if(sortKey===sk){ sortDir=-sortDir; }
        else { sortKey=sk; sortDir=(sk==='nm'||sk==='code'||sk==='jx')?1:-1; }
        render();
      };
    });
  }
  render();
}
function buildDim(prefix, dim){
  var h=dimHead(dim);
  document.getElementById(prefix+'Cards').innerHTML=kpiHtml(h, prefix);
  trendChart(prefix+'Chart', h);
  lineChart(prefix+'CtyChart', h, dim.countries.map(function(c){
    return {name:(CTY_LABEL[c.country]||c.country), color:CTY_COLOR[c.country]||'#888', points: h.W.map(function(w){return c.weeks[w.key].ach;})};
  }), 60, 130);
  document.getElementById(prefix+'CtyTable').innerHTML=ctySection(dim, h);
  lineChart(prefix+'TypeChart', h, dim.types.map(function(t){
    return {name:t.jx, color:TYPE_COLORS[t.jx]||'#888', points: h.W.map(function(w){return t.weeks[w.key].ach;})};
  }), 20, 170);
  document.getElementById(prefix+'TypeTable').innerHTML=typeSection(dim, h);
  whSection(dim, h, prefix+'WhTable');
}
buildDim('tx', D.tx);
buildDim('rv', D.rv);
})();