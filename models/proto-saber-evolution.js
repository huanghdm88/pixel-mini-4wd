/* Hand-authored horizontal voxel cross-sections based on the official Proto-Saber Evolution Premium, Tamiya 19448 photo.
 * Front is +Y, pivot (64,96). Distinct body geometry, not a Magnum recolor. */
(function(){
  'use strict';
  window.createProtoSaberModel=function createProtoSaberModel(){
    const width=128,height=192,maxZ=46;
    const palette={purple:'#655490',purpleLight:'#8b7caf',purpleDark:'#382d53',lavender:'#9c8ac7',red:'#d8354c',redLight:'#ed6474',yellow:'#f2d348',orange:'#eda643',black:'#10171f',rubber:'#24292f',graphite:'#424b56',blueBlack:'#253b49',steel:'#7e8e9e',silver:'#bbc6ce',chrome:'#d8dee1',ivory:'#edf1ed'};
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
        const edge=!inside(x-1+.5,y+.5,points)||!inside(x+1+.5,y+.5,points)||!inside(x+.5,y-1+.5,points)||!inside(x+.5,y+1+.5,points);
        for(let z=Math.max(0,z0);z<=h;z++) {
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
    commonRunningGear({chassis:palette.graphite,bumper:palette.black,rim:palette.silver,roller:palette.lavender,spokes:10});
    // The AR diffuser and deep side channels remain visible underneath the purple shell.
    region([[31,36],[97,36],[101,67],[94,101],[101,137],[107,173],[101,180],[27,180],[21,173],[27,137],[34,101],[27,67]],7,12,palette.blueBlack,{edge:palette.black});
    for(const x of [34,86])rect(x,83,8,38,12,17,palette.black,{edge:palette.graphite});
    // The Evolution carries a wide, jutting central nose flanked by two separated lobes.
    const spear=[[53,42],[75,42],[81,61],[78,83],[84,106],[84,126],[76,150],[71,174],[57,174],[52,150],[44,126],[44,106],[50,83],[47,61]];
    function spearTop(x,y){return y<94?28:y<119?29:29-(y-119)*.15-Math.abs(x-64)*.025;}
    region(spear,13,spearTop,palette.purple,{edge:palette.purpleDark});
    // Triangular front channels are true empty cuts, bordered with near-black aerodynamic rails.
    for(const mirrored of [false,true]) {
      const channel=[[42,118],[50,121],[54,140],[49,157],[43,170],[39,165],[42,147]];
      cut(mirrored?mirror(channel):channel,13,35);
      region(mirrored?mirror(channel):channel,9,12,palette.black);
      const rail=[[42,119],[46,121],[49,143],[43,164],[39,168],[39,162],[45,141]];
      region(mirrored?mirror(rail):rail,12,(x,y)=>26-(y-119)*.11,palette.purpleDark);
    }
    // Pronounced wheel-cover lobes are long swept fenders, unlike the Cobra's closed hood.
    const frontFender=[[22,108],[31,105],[42,113],[47,131],[43,148],[38,169],[29,177],[22,173],[19,158],[19,137],[16,122]];
    for(const mirrored of [false,true]) {
      region(mirrored?mirror(frontFender):frontFender,11,(x,y)=>29-Math.max(0,y-128)*.18,palette.purple,{edge:palette.purpleDark});
      const lip=[[23,169],[29,173],[37,166],[36,174],[28,179],[21,175],[19,168]];
      region(mirrored?mirror(lip):lip,10,17,palette.blueBlack,{edge:palette.black});
      const decal=[[23,114],[30,112],[38,120],[38,127],[31,125],[32,136],[27,132],[23,139],[25,127],[21,123]];
      paint(mirrored?mirror(decal):decal,palette.red);
      const headlamp=[[25,147],[34,143],[38,146],[35,154],[26,160],[23,157]];
      paint(mirrored?mirror(headlamp):headlamp,palette.black);
      const gold=[[26,148],[33,145],[36,147],[33,152],[26,157],[25,155]];
      paint(mirrored?mirror(gold):gold,palette.yellow);
      const lens=[[27,149],[32,147],[34,148],[31,152],[27,154]];
      paint(mirrored?mirror(lens):lens,palette.silver);
      const slats=[[35,113],[44,117],[45,130],[41,126],[40,119],[35,117]];
      paint(mirrored?mirror(slats):slats,palette.silver);
      for(let j=0;j<3;j++){
        const x=mirrored?88+j*3:39-j*3;topLine(x,117,x+1,124,palette.graphite);
      }
    }
    // Sweeping rear side walls rise into the wing end plates around a recessed rear deck.
    const rearWall=[[24,27],[32,23],[39,38],[40,63],[45,85],[43,104],[36,116],[28,105],[25,86],[22,62]];
    for(const mirrored of [false,true]) {
      region(mirrored?mirror(rearWall):rearWall,11,(x,y)=>39-Math.max(0,y-30)*.2,palette.purple,{edge:palette.purpleDark});
      const longFlash=[[26,34],[31,37],[32,49],[38,52],[33,59],[38,70],[32,67],[35,83],[29,77],[27,91],[27,70],[24,64]];
      paint(mirrored?mirror(longFlash):longFlash,palette.red);
      const streak=[[27,39],[29,43],[30,54],[33,56],[29,61],[32,70],[29,69],[29,78],[27,72]];
      paint(mirrored?mirror(streak):streak,palette.redLight);
      const sideOpening=[[31,81],[39,83],[40,99],[35,109],[31,101]];
      cut(mirrored?mirror(sideOpening):sideOpening,14,26);
      region(mirrored?mirror(sideOpening):sideOpening,11,13,palette.black);
    }
    rect(43,32,42,27,12,19,palette.black,{edge:palette.graphite});
    for(const x of [48,77])rect(x,36,4,20,19,24,palette.purpleDark);
    // Silver cockpit bubble sits between the raised shoulders and narrows toward the front.
    const cockpitBase=[[53,50],[75,50],[82,69],[80,88],[72,106],[56,106],[48,88],[46,69]];
    region(cockpitBase,20,(x,y)=>30-Math.abs(x-64)*.08,palette.purple,{edge:palette.purpleDark});
    const canopy=[[60,54],[69,54],[76,63],[77,79],[72,96],[65,102],[56,94],[51,80],[52,66],[56,58]];
    region(canopy,27,(x,y)=>30+8*Math.max(0,1-((x-64)/15)**2-((y-77)/26)**2),
      (x,y)=>x<61?palette.chrome:palette.silver,{edge:palette.steel});
    topLine(61,57,55,76,palette.ivory);topLine(55,76,60,91,palette.ivory);
    topLine(66,56,73,73,palette.steel);topLine(73,73,69,94,palette.steel);
    topLine(58,65,70,65,palette.steel);topLine(54,78,74,78,palette.steel);
    // Strong black/red lightning across the central nose gives the Evo its own identity.
    const darkFlash=[[58,111],[71,109],[68,120],[77,125],[68,134],[72,145],[62,151],[60,165],[53,159],[57,145],[51,139],[60,129],[54,124]];
    paint(darkFlash,palette.black);
    const flash=[[60,114],[68,112],[64,122],[73,126],[63,135],[67,145],[60,147],[59,157],[56,157],[60,144],[55,139],[64,129],[58,124]];
    paint(flash,palette.red);
    topLine(60,116,66,115,palette.redLight);topLine(66,127,60,135,palette.redLight);
    paint([[61,108],[64,106],[68,108],[66,111],[62,111]],palette.yellow);
    for(const mirrored of [false,true])for(let i=0;i<3;i++){
      const x=mirrored?83+i*3:45-i*3;rect(x,84,1,6,29,30,palette.black);
    }
    // A rear black billboard wing, carried by tall swept purple end plates.
    for(const x of [25,100])region([[x,9],[x+3,8],[x+3,42],[x,45]],30,
      (xx,y)=>46-Math.max(0,y-12)*.18,palette.purpleLight,{edge:palette.purpleDark});
    for(const x of [44,80])rect(x,23,4,17,22,39,palette.purpleDark,{edge:palette.graphite});
    region([[28,12],[100,12],[100,33],[28,33]],38,40,palette.black,{edge:palette.purpleDark});
    rect(29,12,70,2,40,41,palette.purpleLight);
    topText('PROTO',34,17,1,palette.yellow);
    topText('SABER EVO',33,24,1,palette.orange);
    const slices=[];
    for(let z=0;z<=maxZ;z++) {
      const canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;
      const c=canvas.getContext('2d'),pixels=c.createImageData(width,height);
      new Uint32Array(pixels.data.buffer).set(voxels[z]);c.putImageData(pixels,0,0);
      slices.push({z,part:z<10?'AR chassis and lavender rollers':z<20?'Silver wheels and split front lobes':z<30?'Purple lightning bodywork':z<39?'Silver cockpit and rear walls':z<43?'Black Evolution wing':'Swept purple end plates',canvas});
    }
    return {width,height,maxZ,slices,palette,partNames:['AR chassis','Silver wheels','Split front lobes','Purple lightning bodywork','Silver cockpit','Swept rear walls','Black Evolution wing']};

  };
}());
