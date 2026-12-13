(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const rad = a => a * Math.PI / 180;
  const repeat = (n, fn) => Array.from({length:n}, (_, i) => fn(i)).join('');
  const ink = '#253e47', grey = '#8fa6ac', silver = '#cedbe0';
  const orange = '#ef8429', rust = '#ad4506', blue = '#156cae';
  const icons = {
    up: 'M12 20V4m-7 7 7-7 7 7', down: 'M12 4v16m-7-7 7 7 7-7',
    play: 'M6 4v16l13-8Z', pause: 'M6 5h4v14H6zM14 5h4v14h-4z',
    step: 'M4 5v14l11-7zM19 5v14', reset: 'M3 4v6h6M3 10a9 9 0 1 1 2 8',
    paper: 'M13 5H5v16h15v-8M9 16l1-4L20 2l3 3-10 10Z'
  };
  function icon(type) {
    const fill = ['play','pause','step'].includes(type) ? 'currentColor' : 'none';
    return `<svg aria-hidden="true" viewBox="0 0 24 24"><path d="${icons[type]}" fill="${fill}" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
  }
  function disk(x,y,r,fill,stroke='none',w=1) {
    return `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" stroke="${stroke}" stroke-width="${w}"/>`;
  }
  function line(d,stroke,w=2) {
    return `<path d="${d}" fill="none" stroke="${stroke}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
  }
  function tag(x,y,label,anchor='middle') {
    return `<text x="${x}" y="${y}" text-anchor="${anchor}">${label}</text>`;
  }
  function label(x,y,name,d) {
    return line(d,'#f5f9f8',6)+line(d,'#486864',2)+tag(x,y,name);
  }
  // Les pièces tournent autour de leur propre origine. Les repères tournent avec elles.
  function rotor(id,x,y,body) {
    return `<g transform="translate(${x} ${y})"><g id="${id}">${body}</g></g>`;
  }
  function rotate(id,a) { $(id).setAttribute('transform', `rotate(${a})`); }
  function gear(r,teeth,face=silver,edge=ink,marker='',depth=r*0.06) {
    const tooth = 2*Math.PI/teeth;
    let points = '';
    for (let i=0; i<teeth; i++) {
      for (const [phase,sign] of [[-.35,-1],[-.15,1],[.15,1],[.35,-1]]) {
        const angle=(i+phase)*tooth, radius=r+depth*sign;
        points += `${(radius*Math.cos(angle)).toFixed(2)},${(radius*Math.sin(angle)).toFixed(2)} `;
      }
    }
    const cutouts = repeat(6,i=>`<g transform="rotate(${i*60})">${disk(0,-r*.55,r*.18,'#f5f9f8',edge,r*.02)}</g>`);
    return `<polygon points="${points}" fill="${face}" stroke="${edge}" stroke-width="${r*.023}" stroke-linejoin="round"/>`
      + disk(0,0,r*.83,'none',edge,r*.024) + cutouts
      + disk(0,0,r*.24,edge) + disk(0,0,r*.145,'#dbe6e7') + disk(0,0,r*.074,ink)
      + (marker ? disk(0,-r*.55,Math.max(5,r*.14),marker,'white',Math.max(1.7,r*.034)) : '');
  }
  function wheel(r,focus=false,marker=true) {
    const tire=focus?rust:ink;
    return disk(0,0,r*.957,'none',tire,r*.096)
      + disk(0,0,r*.955,'none',focus?'#ff9b37':'#506069',r*.045)
      + disk(0,0,r*.90,'none','#a0b5b8',r*.033)
      + disk(0,0,r*.881,'none',ink,r*.009)
      + repeat(24,i=>`<g transform="rotate(${i*15})">${line(`M${(i%2?1:-1)*r*.063} 0V${-r*.03}L0 ${-r*.878}`,'#9bafb4',r*.009)}</g>`)
      + disk(0,0,r*.085,ink) + disk(0,0,r*.049,'#e3eaeb')
      + (marker?disk(-r*.787,0,r*.064,blue,'white',r*.018):'');
  }
  // Tangentes communes aux deux cercles primitifs. Le brin du haut va vers la droite en sens horaire.
  function chainPath(x,y,r,X,R) {
    const t=(r-R)/(X-x), u=Math.sqrt(1-t*t);
    // La plus grande roue est entourée sur plus d’un demi-tour.
    return `M${x+r*t} ${y-r*u}L${X+R*t} ${y-R*u}A${R} ${R} 0 ${R>r?1:0} 1 ${X+R*t} ${y+R*u}L${x+r*t} ${y+r*u}A${r} ${r} 0 ${r>R?1:0} 1 ${x+r*t} ${y-r*u}Z`;
  }
  function chain(id,d,width,pitch,focus=false) {
    const dark=focus?rust:'#30414a', light=focus?'#ffae46':'#d0dbdd';
    // Un maillon distinct rend le déplacement visible même à petite vitesse.
    return line(d,dark,width)
      + `<g id="${id}" fill="none" stroke-linecap="round">
        <path d="${d}" stroke="${light}" stroke-width="${width*.64}" stroke-dasharray="${pitch*.50} ${pitch*.50}"/>
        <path d="${d}" stroke="${dark}" stroke-width="${width*.25}" stroke-dasharray=".1 ${pitch-.1}"/>
        <path d="${d}" stroke="${focus?'#fff5b0':'#ffc637'}" stroke-width="${width*.74}" stroke-dasharray="${pitch*1.35} 9999"/>
      </g>`;
  }
  function runChain(id,travel) {
    const g=$(id), link=g.lastElementChild;
    if (!g.total) g.total=link.getTotalLength();
    g.setAttribute('stroke-dashoffset',-travel);
    link.setAttribute('stroke-dasharray',`14 ${g.total-14}`);
    link.setAttribute('stroke-dashoffset',-travel-g.total*.16);
  }
  function crank(prefix,x,y,r,focus) {
    const arm=focus?orange:'#a7bac3', edge=focus?rust:ink;
    const pedals = [-1,1].map((s,i)=>`<g transform="translate(${s*r} 0)"><g id="${prefix}Foot${i}">
      <rect x="${-r*.31}" y="${-r*.09}" width="${r*.62}" height="${r*.18}" rx="${r*.05}" fill="${edge}" stroke="#fff" stroke-width="1"/>
      ${line(`M${-r*.19} 0H${r*.19}`,focus?'#ffe9a7':'#ffc14b',r*.055)}
    </g></g>`).join('');
    return rotor(prefix+'Cranks',x,y,line(`M-${r} 0H${r}`,edge,r*.22)+line(`M-${r} 0H${r}`,arm,r*.145)
      +disk(0,0,r*.155,arm,edge,2)+disk(0,0,r*.068,edge)+pedals);
  }
  const parts={
    pedalier:['Pédalier','Les deux manivelles portent les pédales. Quand tu appuies, elles tournent autour du même axe.'],
    plateau:['Plateau','C’est la grande roue dentée fixée au pédalier. Regarde ses dents au contact de la chaîne.'],
    chaine:['Chaîne','Elle est faite de maillons articulés. Suis le maillon jaune sur le vélo.'],
    pignon:['Pignon','C’est la petite roue dentée au centre de la roue arrière. Repère-la entre les deux brins de la chaîne.'],
    roue:['Roue arrière','Elle se trouve sous la selle. Suis le point bleu près de la jante pour observer sa rotation.']
  };
  function partIcon(key,selected) {
    const face=selected?orange:silver, edge=selected?rust:ink;
    switch(key) {
      case 'pedalier': return line('M-25 -22 25 22',edge,14)+line('M-25 -22 25 22',face,8)
        +disk(0,0,10,face,edge,3)+disk(0,0,4,ink)+line('M-39 -22H-12M12 22H39',edge,10);
      case 'plateau': return gear(37,24,face,edge);
      case 'pignon': return disk(0,0,37,'none','#cfdddb',2)+gear(25,12,face,edge,'',3.3);
      case 'roue': return wheel(38,selected,false);
      case 'chaine': return `<g transform="rotate(-35)">`+repeat(3,i=>{
        const x=i*22-22;
        return line(`M${x-11} 0h22`,edge,22)+line(`M${x-11} 0h22`,i===1?'white':face,15)
          +disk(x-11,0,4,edge)+disk(x+11,0,4,edge);
      })+'</g>';
    }
  }
  const initialOrder=['pignon','pedalier','roue','plateau','chaine'];
  let piece,order,broken,kind;
  const angles={bike:0,fault:0,mechanism:0,winch:0};
  function highlight(on,x,y,r) {
    return on?disk(x,y,r,'none','#ffb54d',6):'';
  }
  function buildBike() {
    const on = k=>piece===k;
    const path=chainPath(139,191,20,314,40);
    const frame='M139 191 251 69 314 191ZM251 69 482 54 314 191M476 39 515 156Q520 176 540 191M251 69 239 42';
    $('bike1').innerHTML=`
      <ellipse cx="340" cy="312" rx="300" ry="7" fill="#d9e6e1"/>
      ${tag(90,40,'Arrière')+tag(593,40,'Avant')}
      ${rotor('bikeWheel',139,191,wheel(118,on('roue')))}
      <g transform="translate(540 191)">${wheel(118,false,false)}</g>
      ${line('M483 26Q547 9 512 85L491 112M486 33Q428 3 455 75L488 82','#30444c',2)}
      ${line(frame,'#174649',14)+line(frame,'#118675',10)}
      ${line('M253 66 480 51M254 69 311 182M320 184 479 55','#52b7a3',2)}
      ${line('M249 63 234 28M482 56 467 20 505 16',ink,10)}
      ${line('M247 58 234 28M478 47 467 20 497 17','#a5b8bd',5)}
      ${line('M494 16H522',ink,13)}
      <path d="M197 21Q207 13 238 20L273 23Q286 29 266 33L238 34Q227 44 206 37Q195 33 197 21" fill="${ink}"/>
      ${line('M205 24 233 25','#59717a',3)}
      ${disk(540,191,8,ink)+disk(540,191,4,silver)}
      ${highlight(on('pignon'),139,191,29)+highlight(on('plateau'),314,191,49)}
      ${rotor('bikeRear',139,191,gear(20,14,on('pignon')?orange:silver,ink,blue))}
      ${rotor('bikeFront',314,191,gear(40,28,on('plateau')?orange:silver,ink,rust))}
      ${chain('bikeChain',path,on('chaine')?11:7,Math.PI*40/14,on('chaine'))}
      ${crank('bike',314,191,59,on('pedalier'))}
      <g stroke="transparent" fill="transparent" aria-hidden="true">
        <circle class="hot" data-hit="roue" cx="139" cy="191" r="115" stroke-width="14"/>
        <path class="hot" data-hit="chaine" d="${path}" fill="none" stroke-width="23" style="pointer-events:stroke"/>
        <circle class="hot" data-hit="pignon" cx="139" cy="191" r="26"/>
        <circle class="hot" data-hit="plateau" cx="314" cy="191" r="45"/>
        ${rotor('hitCrank',314,191,'<path class="hot" data-hit="pedalier" d="M-67 0H67" stroke-width="24" stroke-linecap="round"/>')}
      </g>`;
    $('piece-name').textContent=parts[piece][0];
    $('piece-note').textContent=parts[piece][1];
    $('detail').innerHTML=partIcon(piece,true);
    updateBike('bike');
  }
  function drawOrder(focus) {
    $('bike-order').innerHTML=order.map((key,i)=>{
      const name=parts[key][0], selected=piece===key;
      return `<li class="${selected?'chosen':''}">
        <button data-piece="${key}" aria-pressed="${selected}"><svg aria-hidden="true" viewBox="-45 -45 90 90">${partIcon(key,selected)}</svg>${name}</button>
        <button class="secondary" data-move="-1" aria-label="Monter ${name}" ${i===0?'disabled':''}>${icon('up')}</button>
        <button class="secondary" data-move="1" aria-label="Descendre ${name}" ${i===order.length-1?'disabled':''}>${icon('down')}</button>
      </li>`;
    }).join('');
    if(focus) {
      const row=$('bike-order').children[order.indexOf(piece)];
      (row.querySelector(`[data-move="${focus}"]:enabled`)||row.querySelector('[data-piece]')).focus({preventScroll:true});
    }
  }
  $('bike-order').onclick=e=>{
    const button=e.target.closest('button');
    if(!button || button.disabled) return;
    const i=[...$('bike-order').children].indexOf(button.closest('li'));
    piece=order[i];
    const step=Number(button.dataset.move)||0;
    if(step) [order[i],order[i+step]]=[order[i+step],order[i]];
    buildBike();
    drawOrder(step || 'part');
  };
  $('bike1').onclick=e=>{
    if(!e.target.dataset.hit) return;
    piece=e.target.dataset.hit;
    buildBike();
    drawOrder();
  };
  function buildFault() {
    // Le brin détendu reste à distance du plateau, y compris lorsque la pédale passe devant.
    const path=broken?'M158 118.34C226 148 257 239 374 260Q421 270 388 283H303C224 283 177 228 120 188.4A40 40 0 0 1 158 118.34Z':chainPath(142,155,40,498,80);
    $('bike3').setAttribute('aria-label','Gros plan du vélo. Roue arrière et pignon à gauche, plateau et pédalier à droite. '+(broken?'La chaîne pend entre les deux roues dentées.':'La chaîne relie les deux roues dentées.'));
    $('bike3').innerHTML=`
      ${rotor('faultWheel',142,155,wheel(131))}
      ${line('M142 155 345 -16M142 155H498L421 -16M498 155 690 -8','#9bb9b4',17)}
      ${line('M142 155 345 -16M142 155H498L421 -16M498 155 690 -8','#c8e3dc',10)}
      ${rotor('faultRear',142,155,gear(40,14,'#aed4ee',ink,blue,4))}
      ${rotor('faultFront',498,155,gear(80,28,silver,ink,rust,4))}
      ${chain('faultChain',path,11,Math.PI*80/14)}
      ${crank('fault',498,155,106,true)}
      ${label(63,32,'Pignon','M65 41 110 127')+disk(110,127,4,ink,'white',1.5)}
      ${label(104,318,'Roue arrière','M104 295 114 281')}
      ${label(490,33,'Plateau','M475 42 457 80')}
      ${label(297,319,'Chaîne',broken?'M296 296 304 284':'M295 295 327 216')}
      <g transform="translate(472 310) scale(.5)">${partIcon('pedalier',true)}</g>
      ${tag(551,318,'Pédalier')}`;
    updateBike('fault');
  }
  function updateBike(key) {
    const a=angles[key], connected=key==='bike'||!broken;
    const driven=connected?a*2:0, crankAngle=a+29;
    rotate(key+'Wheel',driven);
    rotate(key+'Rear',driven);
    rotate(key+'Front',a);
    rotate(key+'Cranks',crankAngle);
    for(const n of [0,1]) rotate(key+'Foot'+n,-crankAngle);
    if(key==='bike') rotate('hitCrank',crankAngle);
    runChain(key+'Chain',connected?rad(a)*(key==='bike'?40:80):0);
    const svg=$(key==='bike'?'bike1':'bike3');
    svg.dataset.pedalAngle=a;
    svg.dataset.wheelAngle=driven;
  }

  // Q2. Les flèches indiquent le sens choisi et s’inversent avec la commande.
  const input=(r,n)=>gear(r,n,'#ffb96a','#994b12',rust,5);
  const output=(r,n)=>gear(r,n,'#9bceef','#245879',blue,5);
  const pitch=2*Math.PI*62/20;
  const mechanisms={
    chain:{
      name:'Chaîne entre le plateau et le pignon',
      mini:gear(17,18,'#ffb96a',rust)+rotor('miniSprocket',42,0,gear(9,10,'#9bceef',blue))+line(chainPath(0,0,17,42,9),ink,2.7),
      diagram:()=>rotor('input',169,160,input(78,32))+rotor('output',512,160,output(39,16))
        +chain('transmission',chainPath(169,160,78,512,39),11,Math.PI*156/32)
        +tag(169,36,'Plateau')+tag(512,77,'Pignon')+label(335,289,'Chaîne','M335 262V224'),
      arrows:s=>curve(169,160,104,180,s,rust)+curve(512,160,66,0,s,blue),
      result:a=>a*2
    },
    gears:{
      name:'Deux roues dentées en contact',
      mini:gear(15,14,'#ffb96a',rust)+rotor('miniGear',30,0,gear(15,14,'#9bceef',blue)),
      diagram:()=>rotor('input',256,155,input(84,28))+rotor('output',424,155,output(84,28))
        +tag(216,37,'Roue d’entrée')+tag(457,37,'Roue de sortie'),
      arrows:s=>curve(256,155,109,180,s,rust)+curve(424,155,109,0,-s,blue),
      result:a=>-a
    },
    rack:{
      name:'Pignon et crémaillère',
      mini:gear(13,14,'#ffb96a',rust)+line('M-25 16H25',blue,7),
      diagram:()=>{
        let teeth='';
        for(let i=-10;i<10;i++) {
          const x=340+i*pitch;
          teeth+=`H${x+.14*pitch}L${x+.35*pitch} 184H${x+.65*pitch}L${x+.86*pitch} 196`;
        }
        return line('M52 235H628','#afc6c7',7)+rotor('input',340,128,input(62,20))
          +`<g id="output">
            <path d="M${340-10*pitch} 196${teeth}H${340+10*pitch}V229H${340-10*pitch}Z" fill="#9bceef" stroke="#245879" stroke-width="2"/>
            ${disk(340,212,10,blue,'white',3)}</g>`+tag(340,36,'Pignon')+tag(340,304,'Crémaillère');
      },
      arrows:s=>curve(340,128,88,-9,s,rust,36)+arrow(340+s*72,260,340-s*72,260,blue),
      result:a=>-rad(a)*62
    }
  };
  function head(x,y,angle,color) {
    return `<path transform="translate(${x} ${y}) rotate(${angle})" d="M5 0 -12 -9 -12 9Z" fill="${color}"/>`;
  }
  function arrow(x,y,X,Y,color) {
    return line(`M${x} ${y}L${X} ${Y}`,color,5)+head(X,Y,Math.atan2(Y-y,X-x)*180/Math.PI,color);
  }
  function curve(x,y,r,center,s,color,half=53) {
    const point=t=>[x+r*Math.cos(rad(t)),y+r*Math.sin(rad(t))];
    const start=point(center-s*half), end=point(center+s*half);
    return line(`M${start}A${r} ${r} 0 0 ${s===1?1:0} ${end}`,color,5)+head(...end,center+s*(half+90),color);
  }
  function sense() {return Number($('direction').value);}
  function buildMechanism() {
    const m=mechanisms[kind];
    $('mechanism').innerHTML=m.diagram()+'<g id="directions"></g>';
    $('mechanism').setAttribute('aria-label',m.name+'. Entrée orange, sortie bleue.');
    $('mechanism').dataset.kind=kind;
    drawArrows();
    updateMechanism();
  }
  function drawArrows() {
    $('directions').innerHTML=mechanisms[kind].arrows(sense());
    $('mechanism-note').textContent='Change le sens de l’entrée. Que fait la pièce de sortie ?';
  }
  function updateMechanism() {
    const a=angles.mechanism, result=mechanisms[kind].result(a);
    rotate('input',a);
    if(kind==='rack') $('output').setAttribute('transform',`translate(${result} 0)`);
    else rotate('output',result+(kind==='gears'?180/28:0));
    if(kind==='chain') runChain('transmission',rad(a)*78);
    $('mechanism').dataset.inputAngle=a;
    $('mechanism').dataset.outputValue=result;
    if(kind==='rack' && a*sense()>=90) {
      stop();
      $('mechanism-note').textContent='Fin de course. Inverse le sens de l’entrée pour faire revenir la crémaillère.';
    }
  }
  $('direction').onchange=drawArrows;
  document.querySelectorAll('[data-mechanism]').forEach((btn,i)=>{
    const x=[-22,-15,0][i], y=i===2?-4:0;
    btn.insertAdjacentHTML('afterbegin',`<svg viewBox="-46 -26 92 52" aria-hidden="true"><g transform="translate(${x} ${y})">${mechanisms[btn.dataset.mechanism].mini}</g></svg>`);
    btn.onclick=()=>{
      stop();
      kind=btn.dataset.mechanism;
      angles.mechanism=0;
      document.querySelectorAll('[data-mechanism]').forEach(b=>b.setAttribute('aria-pressed',b===btn));
      buildMechanism();
    };
  });
  function buildWinch() {
    $('winch').innerHTML=`
      <defs>
        <linearGradient id="motorPaint" x2="0" y2="1">
          <stop stop-color="#65b7a8"/><stop offset=".25" stop-color="#b1e6d9"/>
          <stop offset=".58" stop-color="#47a997"/><stop offset="1" stop-color="#237267"/>
        </linearGradient>
        <linearGradient id="steel" x2="0" y2="1">
          <stop stop-color="#63828b"/><stop offset=".4" stop-color="#e4edef"/>
          <stop offset="1" stop-color="#63828b"/>
        </linearGradient>
      </defs>
      ${label(145,37,'Moteur','M145 48V80')}
      ${label(332,37,'Engrenages','M327 48V75L342 91')}
      ${label(515,37,'Tambour','M515 48V79')}
      ${line('M16 163H44V130H90M16 178H58V148H90',ink,4)}
      <path d="M37 67 18 105H32L26 130 52 89H37L47 67Z" fill="#ffb747" stroke="#984715" stroke-width="2"/>
      ${tag(99,234,'Alimentation')+tag(99,260,'électrique')}
      ${line('M53 207V178','#536f73')}
      <rect x="106" y="167" width="93" height="23" rx="4" fill="url(#steel)" stroke="${ink}" stroke-width="3"/>
      <path d="M98 85H207V171H98C65 171 65 85 98 85Z" fill="url(#motorPaint)" stroke="${ink}" stroke-width="3"/>
      ${repeat(7,i=>line(`M${103+i*13} 98v60`,'#20665e',4))}
      <ellipse cx="207" cy="128" rx="18" ry="43" fill="#519b94" stroke="${ink}" stroke-width="3"/>
      <ellipse cx="207" cy="128" rx="8" ry="17" fill="#1e5554"/>
      ${arrow(231,128,244,128,ink)+arrow(414,128,431,128,ink)}
      ${rotor('pinion',283,128,gear(30,12,'#ffc079',rust,rust,4))}
      ${rotor('reduction',358,128,gear(45,18,'#9bceef','#245879',blue,4))}
      ${curve(283,128,50,239,1,rust,38)+curve(358,128,64,78,-1,blue,37)}
      <rect x="448" y="92" width="117" height="72" fill="url(#steel)" stroke="${ink}" stroke-width="2"/>
      <ellipse cx="448" cy="128" rx="14" ry="51" fill="#527681" stroke="${ink}" stroke-width="3"/>
      ${repeat(10,i=>`<path d="M${472+i*8} 91q-17 37 0 74" stroke="#845127" fill="none" stroke-width="8"/><path d="M${472+i*8} 91q-17 37 0 74" stroke="#faae4d" fill="none" stroke-width="5"/>`)}
      <ellipse cx="565" cy="128" rx="18" ry="51" fill="#b8d2d7" stroke="${ink}" stroke-width="3"/>
      <g transform="translate(565 128) scale(.36 1)">
        ${rotor('drum',0,0,line('M0 -40V40M-40 0H40','#5c828e',6)+disk(0,-38,9,blue,'white',2))}
        ${disk(0,0,10,ink)}
      </g>
      ${curve(565,128,72,0,-1,blue,39)}
      ${label(615,211,'Câble','M572 204H539')}
      <path id="rope" stroke="#865124" stroke-width="7"/>
      <path id="twist" stroke="#ffb24c" stroke-width="4" stroke-dasharray="5 2"/>
      <g id="load">
        ${line('M536 0q-10 6 -4 13t12 -3',ink,5)+line('M536 14 504 32H568Z',ink,3)}
        <rect x="495" y="30" width="82" height="45" rx="4" stroke="#784519" fill="#ffc676" stroke-width="3"/>
        ${line('M500 34 572 71M572 34 500 71','#ce863c',5)}
        ${line('M506 32V73M566 32V73','#92541a',5)}
        ${tag(628,60,'Charge')}
      </g>
      ${arrow(453,328,453,250,'#117968')}`;
    updateWinch();
  }
  function updateWinch() {
    const a=angles.winch, lift=a*.55, y=282-lift;
    rotate('pinion',a*1.5);
    rotate('reduction',10-a);
    rotate('drum',-a);
    for(const id of ['rope','twist']) $(id).setAttribute('d',`M536 161V${y}`);
    $('twist').setAttribute('stroke-dashoffset',lift);
    $('load').setAttribute('transform',`translate(0 ${y})`);
    $('winch').dataset.lift=lift;
    if(a>=120) {
      stop();
      $('winch-note').textContent='La charge est en haut. Relance le treuil pour observer à nouveau la montée.';
    } else if(a===0) $('winch-note').textContent='Suis les deux points colorés sur les engrenages et le point bleu du tambour.';
  }

  // Une seule animation en cours. Les angles et l’ordre des pièces restent en mémoire sur cette page.
  let active=null, last=0, frame;
  const labels={};
  function showPlay(key,playing) {
    const button=$(key+'-play');
    button.innerHTML=icon(playing?'pause':'play')+`<span data-label="${labels[key]}">${playing?'Pause':labels[key]}</span>`;
    button.setAttribute('aria-pressed',playing);
  }
  function stop() {
    if(!active) return;
    cancelAnimationFrame(frame);
    showPlay(active,false);
    active=null;
  }
  function move(key,degrees) {
    if(key==='mechanism') {
      angles.mechanism+=degrees*sense();
      if(kind==='rack') angles.mechanism=Math.max(-90,Math.min(90,angles.mechanism));
      updateMechanism();
    } else if(key==='winch') {
      if(angles.winch>=120) { angles.winch=0; updateWinch(); }
      angles.winch=Math.min(120,angles.winch+degrees);
      updateWinch();
    } else {
      angles[key]+=degrees;
      updateBike(key);
    }
  }
  function tick(t) {
    const dt=Math.max(0,Math.min(t-last,70))/1000;
    last=t;
    move(active,dt*(active==='winch'?24:active==='mechanism'&&kind==='rack'?26:40));
    if(active) frame=requestAnimationFrame(tick);
  }
  function play(key) {
    const pause=active===key;
    stop();
    if(pause) return;
    active=key;
    showPlay(key,true);
    last=performance.now();
    frame=requestAnimationFrame(tick);
  }
  for(const key of Object.keys(angles)) {
    const button=$(key+'-play');
    labels[key]=button.textContent;
    showPlay(key,false);
    button.onclick=()=>play(key);
    $(key+'-step').insertAdjacentHTML('afterbegin',icon('step'));
    $(key+'-step').onclick=()=>{stop();move(key,15);};
  }
  document.querySelectorAll('[id$="-reset"],#restart').forEach(b=>b.insertAdjacentHTML('afterbegin',icon('reset')));
  document.querySelectorAll('.sheet h3,.diagnosis h3,.duo').forEach(el=>el.insertAdjacentHTML('afterbegin',icon('paper')));
  $('mechanism-reset').onclick=()=>{stop();angles.mechanism=0;buildMechanism();};
  $('winch-reset').onclick=()=>{stop();angles.winch=0;updateWinch();};
  function resetFault() {
    stop();
    angles.fault=0;
    broken=true;
    $('repair-choice').value='';
    $('repair-test').disabled=true;
    $('repair-panel').open=false;
    $('fault-note').textContent='Suis les repères sur le plateau, la chaîne, le pignon et la roue.';
    buildFault();
  }
  $('fault-reset').onclick=resetFault;
  $('repair-choice').onchange=()=>{$('repair-test').disabled=!$('repair-choice').value;};
  $('repair-test').onclick=()=>{
    const choice=$('repair-choice');
    if(!choice.value) return;
    stop();
    broken=choice.value!=='chain';
    angles.fault=0;
    buildFault();
    $('fault-note').textContent='Essai · '+choice.selectedOptions[0].text+'. Compare avec le vélo en panne.';
    if(matchMedia('(max-width:820px)').matches) $('bike3').scrollIntoView({block:'center'});
    play('fault');
  };
  function restart() {
    stop();
    piece='pedalier';
    order=initialOrder.slice();
    angles.bike=0;
    angles.winch=0;
    $('direction').value='1';
    drawOrder();
    buildBike();
    document.querySelector('[data-mechanism="chain"]').click();
    resetFault();
    buildWinch();
  }
  $('restart').onclick=restart;
  document.addEventListener('visibilitychange',()=>{if(document.hidden) stop();});
  restart();
})();
