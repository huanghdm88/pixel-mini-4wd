/* Hand-authored horizontal voxel cross-sections based on the official Spin Cobra Premium, Tamiya 19450 photo.
 * Front is +Y, pivot (64,96). Distinct body geometry, not a Magnum recolor. */
(function(){
  'use strict';
  window.createSpinCobraModel=function createSpinCobraModel(){
    const width=128,height=192,maxZ=42;
    const palette={blue:'#214697',blueLight:'#4f71b8',blueDark:'#132851',ivory:'#e7e8de',ivoryShade:'#bbc0be',red:'#e54748',yellow:'#f4ce45',orange:'#e88437',black:'#131920',rubber:'#252a30',graphite:'#414a53',steel:'#8f9fa7',silver:'#cdd7de',glass:'#3d4c5c',glassLight:'#8197a9',bronze:'#a47a3f'};
    const N=width*height, voxels=Array.from({length:maxZ+1},()=>new Uint32Array(N));
    const rgbCache=new Map();
    const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
    function rgba(hex,light=1) {
      const key=hex+':'+light.toFixed(3);
      if(rgbCache.has(key))return rgbCache.get(key);
      const value=parseInt(hex.slice(1),16);
      const r=clamp(Math.round(((value>>16)&255)*light),0,255),g=clamp(Math.round(((value>>8)&255)*light),0,255),b=clamp(Math.round((value&255)*light),0,255);
      const packed=(255<<24)|(b<<16)|(g<<8)|r;rgbCache.set(key,packed>>>0);return packed>>>0;
    }
    function inside(x,y,points) {
      let yes=false;
      for(let i=0,j=points.length-1;i<points.length;j=i++) {
        const a=points[i],b=points[j];
        if(((a[1]>y)!==(b[1]>y))&&(x<(b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0]))yes=!yes;
      }
      return yes;
    }
    function region(points,z0,top,color,options={}) {
      const minX=Math.max(0,Math.floor(Math.min(...points.map(p=>p[0])))),maxX=Math.min(width-1,Math.ceil(Math.max(...points.map(p=>p[0]))));
      const minY=Math.max(0,Math.floor(Math.min(...points.map(p=>p[1])))),maxY=Math.min(height-1,Math.ceil(Math.max(...points.map(p=>p[1]))));
      for(let y=minY;y<=maxY;y++)for(let x=minX;x<=maxX;x++) {
        if(!inside(x+.5,y+.5,points))continue;
        const h=clamp(Math.floor(typeof top==='function'?top(x,y):top),0,maxZ);
        const base=typeof z0==='function'?z0(x,y):z0;
        const edge=!inside(x-1+.5,y+.5,points)||!inside(x+1+.5,y+.5,points)||!inside(x+.5,y-1+.5,points)||!inside(x+.5,y+1+.5,points);
        for(let z=Math.max(0,Math.ceil(base));z<=h;z++) {
          let c=typeof color==='function'?color(x,y,z,h):color;
          if(options.edge&&edge)c=options.edge;
          const light=z===h?1:options.flat?1:.66+.25*z/Math.max(1,h);
          voxels[z][y*width+x]=rgba(c,light);
        }
      }
    }
    function rect(x,y,w,h,z0,z1,color,options) {region([[x,y],[x+w,y],[x+w,y+h],[x,y+h]],z0,z1,color,options);}
    function disk(cx,cy,r,z0,z1,color,options={}) {
      for(let y=Math.max(0,Math.floor(cy-r));y<=Math.min(height-1,Math.ceil(cy+r));y++)for(let x=Math.max(0,Math.floor(cx-r));x<=Math.min(width-1,Math.ceil(cx+r));x++) {
        const d=(x-cx)**2+(y-cy)**2;if(d>r*r)continue;
        for(let z=z0;z<=z1;z++)voxels[z][y*width+x]=rgba(options.edge&&d>(r-1)**2?options.edge:color,z===z1?1:.78);
      }
    }
    function topPixel(x,y,c) {
      x=Math.round(x);y=Math.round(y);if(x<0||x>=width||y<0||y>=height)return;
      for(let z=maxZ;z>=0;z--)if(voxels[z][y*width+x]){voxels[z][y*width+x]=rgba(c);return;}
    }
    function topLine(x0,y0,x1,y1,c) {
      const steps=Math.max(Math.abs(x1-x0),Math.abs(y1-y0));
      for(let i=0;i<=steps;i++)topPixel(x0+(x1-x0)*i/Math.max(1,steps),y0+(y1-y0)*i/Math.max(1,steps),c);
    }
    const glyphs={
      M:['10001','11011','10101','10001','10001'],A:['01110','10001','11111','10001','10001'],
      G:['01111','10000','10111','10001','01110'],N:['10001','11001','10101','10011','10001'],
      U:['10001','10001','10001','10001','01110'],C:['01111','10000','10000','10000','01111'],
      Y:['10001','01010','00100','00100','00100'],L:['10000','10000','10000','10000','11111'],
      O:['01110','10001','10001','10001','01110'],E:['11111','10000','11110','10000','11111']};
    function topText(text,x,y,scale,c) {
      for(const ch of text) {
        const g=glyphs[ch];if(g)g.forEach((row,yy)=>[...row].forEach((v,xx)=>{if(v==='1')for(let a=0;a<scale;a++)for(let b=0;b<scale;b++)topPixel(x+xx*scale+a,y+yy*scale+b,c);}));
        x+=6*scale;
      }
    }
    const mirror=pts=>pts.map(([x,y])=>[128-x,y]).reverse();
    Object.assign(glyphs,{
      B:['11110','10001','11110','10001','11110'],P:['11110','10001','11110','10000','10000'],
      R:['11110','10001','11110','10010','10001'],S:['01111','10000','01110','00001','11110'],
      T:['11111','00100','00100','00100','00100'],I:['111','010','010','010','111'],
      V:['10001','10001','10001','01010','00100'],D:['11110','10001','10001','10001','11110'],
      F:['11111','10000','11110','10000','10000'],H:['10001','10001','11111','10001','10001'],
      ' ':['00000','00000','00000','00000','00000']
    });
    function paint(points,color) {
      for(let y=Math.max(0,Math.floor(Math.min(...points.map(p=>p[1]))));y<=Math.min(height-1,Math.ceil(Math.max(...points.map(p=>p[1]))));y++)
        for(let x=Math.max(0,Math.floor(Math.min(...points.map(p=>p[0]))));x<=Math.min(width-1,Math.ceil(Math.max(...points.map(p=>p[0]))));x++)
          if(inside(x+.5,y+.5,points))topPixel(x,y,typeof color==='function'?color(x,y):color);
    }
    function cut(points,z0,z1) {
      for(let y=0;y<height;y++)for(let x=0;x<width;x++)if(inside(x+.5,y+.5,points))
        for(let z=z0;z<=Math.min(z1,maxZ);z++)voxels[z][y*width+x]=0;
    }
    function commonRunningGear(opts) {
      const {chassis,bumper,rim,roller}=opts;
      region([[32,30],[96,30],[105,51],[101,86],[95,115],[101,164],[109,178],[109,184],[19,184],[19,178],[27,164],[33,115],[27,86],[23,51]],2,7,chassis,{edge:palette.black});
      rect(6,179,116,7,5,8,bumper,{edge:palette.graphite});
      rect(23,176,82,4,7,9,chassis);
      rect(12,24,104,6,5,7,bumper,{edge:palette.graphite});
      rect(50,42,28,114,5,11,palette.graphite,{edge:palette.black});
      for(const y of [53,142])rect(12,y-2,104,4,10,12,palette.steel,{edge:palette.graphite});
      for(const cy of [53,142])for(const cx of [17,111]) {
        const radius=13,centerZ=13;
        for(let z=0;z<=26;z++) {
          const half=Math.sqrt(Math.max(0,radius*radius-(z-centerZ)**2));
          for(let x=cx-7;x<=cx+7;x++)for(let y=Math.ceil(cy-half);y<=Math.floor(cy+half);y++) {
            const edge=Math.abs(x-cx)>5,tread=(y+Math.floor(z/3))%6===0;
            voxels[z][y*width+x]=rgba(edge?'#11161c':tread?'#3c444a':palette.rubber);
          }
        }
        for(const x of [cx-7,cx+7])for(let z=3;z<=23;z++)for(let y=cy-10;y<=cy+10;y++) {
          const rr=(z-centerZ)**2+(y-cy)**2;if(rr>99)continue;
          const a=Math.atan2(z-centerZ,y-cy);
          const spoke=Math.abs(Math.sin(a*opts.spokes/2))<.28;
          voxels[z][y*width+x]=rgba(rr>72||rr<10||spoke?rim:'#171d24');
        }
      }
      for(const [cx,cy,r] of [[7,180,7],[121,180,7],[8,25,6],[120,25,6]]) {
        disk(cx,cy,r+1,5,8,chassis,{edge:palette.graphite});
        disk(cx,cy,r,9,10,roller,{edge:palette.graphite});
        disk(cx,cy,r-2,11,11,roller,{edge:palette.steel});
        for(let i=0;i<4;i++){const a=i*Math.PI/2;disk(Math.round(cx+Math.cos(a)*(r-3)),Math.round(cy+Math.sin(a)*(r-3)),1,11,11,palette.black);}
        disk(cx,cy,1,11,12,palette.steel);
      }
    }
    commonRunningGear({chassis:palette.ivory,bumper:palette.ivory,rim:palette.bronze,roller:palette.silver,spokes:3});
    // The Cobra has a rounded, fully cowled broad nose, not the Magnum's narrow spear.
    const floor=[[37,40],[91,40],[99,68],[94,102],[105,123],[109,154],[99,174],[29,174],[19,154],[23,123],[34,102],[29,68]];
    region(floor,9,(x,y)=>y>153?16:19,palette.blue,{edge:palette.blueDark});
    const frontHood=[[29,105],[45,100],[54,109],[74,109],[83,100],[99,105],[108,123],[105,150],[96,174],[32,174],[23,150],[20,123]];
    function bonnetTop(x,y){return 28-Math.max(0,y-129)*.23-Math.abs(x-64)*.025;}
    region(frontHood,12,bonnetTop,palette.blue,{edge:palette.blueDark});
    // Two swollen cobra-eye fenders wrap the front wheels in a continuous blue bridge.
    const fender=[[20,108],[30,100],[42,108],[43,134],[39,157],[34,173],[24,167],[20,151],[17,129]];
    for(const mirrored of [false,true]) {
      const pts=mirrored?mirror(fender):fender;
      region(pts,12,(x,y)=>29-Math.max(0,y-123)*.22,palette.blue,{edge:palette.blueDark});
      const redFlame=[[22,114],[31,106],[34,118],[40,125],[34,132],[40,143],[31,140],[27,151],[25,137],[20,128]];
      const flame=[[24,116],[30,111],[32,121],[37,127],[30,132],[35,140],[28,138],[26,144],[26,132],[23,126]];
      paint(mirrored?mirror(redFlame):redFlame,palette.red);
      paint(mirrored?mirror(flame):flame,palette.yellow);
      const lens=[[26,137],[31,133],[35,137],[34,149],[31,162],[27,165],[25,158],[24,146]];
      paint(mirrored?mirror(lens):lens,palette.black);
      const glass=[[27,139],[31,136],[33,139],[32,150],[29,161],[27,161],[26,155],[26,145]];
      paint(mirrored?mirror(glass):glass,(x,y)=>(x+y)%7<2?palette.glassLight:palette.silver);
      const gx=mirrored?98:28;topLine(gx,140,gx-1,155,palette.ivory);
    }
    // Flared rear shoulders and swept side blades leave a pronounced hourglass waist.
    const rear=[[25,39],[36,34],[45,40],[47,62],[42,82],[45,91],[33,109],[25,105],[23,91],[22,62]];
    for(const mirrored of [false,true]) {
      region(mirrored?mirror(rear):rear,12,(x,y)=>y<63?27:24,palette.blue,{edge:palette.blueDark});
      const flank=[[24,44],[34,39],[40,45],[34,54],[41,59],[32,65],[36,74],[27,83],[24,78],[28,65],[23,58]];
      const inner=[[26,46],[33,42],[37,46],[31,54],[37,59],[29,65],[32,74],[27,78],[27,68],[25,60]];
      paint(mirrored?mirror(flank):flank,palette.red);
      paint(mirrored?mirror(inner):inner,palette.yellow);
      const vent=[[26,65],[32,62],[39,63],[41,67],[38,72],[28,75],[25,72]];
      cut(mirrored?mirror(vent):vent,21,32);
      region(mirrored?mirror(vent):vent,15,18,palette.black);
      const sideBlade=[[24,84],[34,88],[45,93],[35,103],[24,108],[22,103]];
      region(mirrored?mirror(sideBlade):sideBlade,14,(x,y)=>23+(105-y)*.12,palette.blueLight,{edge:palette.blueDark});
      paint(mirrored?mirror([[25,87],[33,91],[38,94],[31,96],[26,103],[25,97]]):[[25,87],[33,91],[38,94],[31,96],[26,103],[25,97]],palette.red);
    }
    // A high compact cockpit and sloped black windscreen distinguish the Cobra's roof line.
    region([[50,40],[78,40],[83,57],[82,77],[78,96],[72,111],[56,111],[50,96],[46,77],[45,57]],17,
      (x,y)=>y<67?34:35-(y-67)*.19,palette.blue,{edge:palette.blueDark});
    region([[57,42],[71,42],[76,53],[72,62],[56,62],[52,53]],30,36,palette.blueLight,{edge:palette.blue});
    const windscreen=[[52,65],[76,65],[79,74],[76,91],[69,108],[59,108],[52,94],[48,77]];
    region(windscreen,27,(x,y)=>35-(y-67)*.16,
      (x,y)=>x<58?palette.glassLight:palette.glass,{edge:palette.blueDark});
    topLine(53,68,55,92,palette.silver);topLine(54,68,56,90,palette.glassLight);
    // Layered silver intake louvers step down the center of the broad bonnet.
    for(let j=0;j<4;j++) {
      const yy=112+j*8,ww=12+j;
      paint([[64-ww,yy],[64+ww,yy],[64+ww-2,yy+5],[64,yy+8],[64-ww+2,yy+5]],palette.silver);
      topLine(64-ww+2,yy+1,64+ww-2,yy+1,palette.ivory);
      topLine(64-ww+2,yy+6,64,yy+8,palette.graphite);
    }
    paint([[58,102],[67,104],[61,109],[68,109],[61,116],[64,110],[57,109],[63,105]],palette.red);
    paint([[45,146],[52,151],[49,158],[56,154],[53,163],[45,168],[48,159],[42,163]],palette.red);
    paint([[48,149],[51,152],[48,158],[51,157],[48,163],[47,163]],palette.yellow);
    paint(mirror([[45,146],[52,151],[49,158],[56,154],[53,163],[45,168],[48,159],[42,163]]),palette.red);
    paint(mirror([[48,149],[51,152],[48,158],[51,157],[48,163],[47,163]]),palette.yellow);
    // A single inset airfoil bridges the two swept fins and leaves the space below it open.
    const wingTop=y=>37-(y-24)*.27;
    region([[31,24],[97,24],[94,35],[34,35]],(x,y)=>Math.floor(wingTop(y))-2,(x,y)=>wingTop(y),
      (x,y,z,top)=>z<top?palette.blueDark:y<26?palette.blueLight:palette.blue);
    const fin=[[27,14],[30,14],[33,21],[37,32],[44,44],[45,49],[39,49],[34,37],[30,26],[26,17]];
    for(const points of [fin,mirror(fin)]) {
      region(points,(x,y)=>25+Math.max(0,44-y)*.47,(x,y)=>31+(48-y)*.32,
        (x,y,z,top)=>z===top?palette.blueLight:z===top-1?palette.blue:palette.blueDark);
    }
    // Small readable markings belong to the blue front plate and rear deck.
    topText('SPIN COBRA',35,164,1,palette.ivory);
    topText('COBRA',50,49,1,palette.silver);
    const slices=[];
    for(let z=0;z<=maxZ;z++) {
      const canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;
      const c=canvas.getContext('2d'),pixels=c.createImageData(width,height);
      new Uint32Array(pixels.data.buffer).set(voxels[z]);c.putImageData(pixels,0,0);
      slices.push({z,part:z<10?'White Super-II chassis':z<20?'Bronze wheels and rounded nose':z<29?'Flame fenders and silver intakes':z<37?'Cobra cockpit':'Twin rear blade fins',canvas});
    }
    return {width,height,maxZ,slices,palette,partNames:['White Super-II chassis','Bronze wheels','Rounded full-width nose','Flame fenders','Silver intake louvers','Cobra cockpit','Twin rear blade fins']};

  };
}());
