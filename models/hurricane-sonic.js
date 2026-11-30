/* Hand-authored distinct horizontal cross-sections from official Tamiya product photography.
 * Front is +Y; pivot is (64,96). No pixels from the cardboard/background are used. */
(function () {
  'use strict';
  window.createHurricaneSonicModel = function createHurricaneSonicModel() {
    const width=128, height=192, maxZ=43;
    const palette={blue:'#26348d',blueLight:'#4454b6',blueDark:'#171f57',
      ivory:'#e9e7d1',ivoryShade:'#b7b9ae',red:'#bd303a',redDark:'#82262d',
      yellow:'#f7d637',orange:'#ee8d39',black:'#151a20',rubber:'#242930',
      graphite:'#3e454c',steel:'#9bacae',silver:'#d2dbd4',glass:'#111a25',
      glassLight:'#344c62',gold:'#b4a04a',green:'#087c73',teal:'#178f91',gunmetal:'#36383e',amber:'#ad844b',amberLight:'#cba567'};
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
    Object.assign(glyphs,{S:['01111','10000','01110','00001','11110'],I:['11111','00100','00100','00100','11111'],T:['11111','00100','00100','00100','00100'],R:['11110','10001','11110','10100','10010'],D:['11110','10001','10001','10001','11110'],H:['10001','10001','11111','10001','10001'],Z:['11111','00010','00100','01000','11111']});
    function surfacePolygon(points,c) {
      for(let y=0;y<height;y++)for(let x=0;x<width;x++)if(inside(x+.5,y+.5,points))topPixel(x,y,c);
    }
    function wheels(rimColor,frontCap=false) {
      for(const y of [53,140])rect(13,y-2,102,4,9,12,palette.steel,{edge:palette.graphite});
      for(const cy of [53,140])for(const cx of [17,111]) {
        for(let z=0;z<=28;z++) {
          const half=Math.sqrt(Math.max(0,196-(z-14)**2));
          for(let x=cx-7;x<=cx+7;x++)for(let y=Math.ceil(cy-half);y<=Math.floor(cy+half);y++) {
            const shoulder=Math.abs(x-cx)>5,tread=(y+Math.floor(z/4))%6===0;
            voxels[z][y*width+x]=rgba(shoulder?'#11151b':tread?'#393e43':palette.rubber);
          }
        }
        for(const x of [cx-7,cx+7])for(let z=3;z<=25;z++)for(let y=cy-11;y<=cy+11;y++) {
          const d=(z-14)**2+(y-cy)**2;if(d>121)continue;
          let col=d>91?palette.black:rimColor;
          if(frontCap&&cy===140)col=d>91?rimColor:d>64?palette.black:palette.graphite;
          else if(d<8||Math.abs(z-14)<1.2||Math.abs(y-cy)<1.2)col=palette.gold;
          voxels[z][y*width+x]=rgba(col,x===cx+7?.9:1);
        }
      }
    }
    function rollers(frontColor,sideColor) {
      for(const [cx,cy,r] of [[8,178,7],[120,178,7],[15,94,5],[113,94,5]]) {
        disk(cx,cy,r+1,5,8,palette.black,{edge:'#0b1117'});
        disk(cx,cy,r,9,10,cy>150?frontColor:sideColor,{edge:palette.graphite});
        disk(cx,cy,r-2,10,11,cy>150?frontColor:sideColor);
        disk(cx,cy,2,11,12,palette.steel,{edge:palette.black});
      }
    }
    function finish(partNames) {
      const slices=[];
      for(let z=0;z<=maxZ;z++) {
        const canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;
        const ctx=canvas.getContext('2d'),pixels=ctx.createImageData(width,height);
        new Uint32Array(pixels.data.buffer).set(voxels[z]);ctx.putImageData(pixels,0,0);
        slices.push({z,part:partNames[z<9?0:z<17?1:z<28?2:z<35?3:4],canvas});
      }
      return {slices,width,height,maxZ,palette,partNames};
    }
    // Hurricane Sonic: broad white/red H-tail, angular cockpit and a separate front crosswing.
    region([[34,32],[94,32],[106,54],[101,101],[96,153],[112,174],[112,182],[16,182],[16,174],[32,153],[27,101],[22,54]],2,8,palette.black,{edge:'#0b1117'});
    rect(9,178,110,9,4,8,palette.black,{edge:palette.graphite});
    rect(25,181,78,2,8,9,palette.steel);
    rect(26,30,76,8,3,7,palette.graphite);
    wheels(palette.yellow);
    rect(50,42,28,116,7,14,palette.graphite,{edge:palette.black});
    for(const x of [37,80])for(let y=127;y<163;y+=7)rect(x,y,11,3,13,15,palette.steel,{edge:palette.black});
    const hull=[[52,32],[76,32],[85,52],[88,88],[82,112],[81,149],[75,163],[64,169],[53,163],[47,149],[46,112],[40,88],[43,52]];
    region(hull,11,(x,y)=>y<105?28:28-(y-105)*.18,palette.ivory,{edge:palette.ivoryShade});
    const nose=[[48,103],[80,103],[76,126],[68,151],[64,160],[60,151],[52,126]];
    surfacePolygon(nose,palette.red);
    surfacePolygon([[54,110],[58,111],[64,145],[59,137]],palette.yellow);
    surfacePolygon(mirror([[54,110],[58,111],[64,145],[59,137]]),palette.yellow);
    // Wide raised tail shoulders lead into the orange-louvered rear bridge.
    const rear=[[24,31],[45,32],[48,54],[46,72],[41,109],[24,103],[20,77],[21,47]];
    for(const side of [false,true]) {
      const pts=side?mirror(rear):rear;
      region(pts,13,(x,y)=>34-Math.max(0,y-40)*.17,palette.ivory,{edge:palette.ivoryShade});
      surfacePolygon(side?mirror([[23,35],[43,36],[45,55],[41,72],[36,95],[26,99],[23,79]]):[[23,35],[43,36],[45,55],[41,72],[36,95],[26,99],[23,79]],palette.red);
      surfacePolygon(side?mirror([[26,71],[41,69],[29,94]]):[[26,71],[41,69],[29,94]],palette.black);
      surfacePolygon(side?mirror([[27,74],[37,73],[29,89]]):[[27,74],[37,73],[29,89]],palette.graphite);
      for(let y=39;y<=56;y+=6) {
        const pts=[[24,y],[43,y+1],[43,y+4],[24,y+3]];
        surfacePolygon(side?mirror(pts):pts,palette.orange);
        topLine(side?85:24,y+4,side?104:43,y+4,palette.ivory);
      }
      // The teal lower sill is a real exposed sidewall volume.
      region(side?mirror([[24,74],[27,76],[39,99],[39,106],[27,101],[22,85]]):[[24,74],[27,76],[39,99],[39,106],[27,101],[22,85]],13,19,palette.green);
    }
    // Faceted trapezoidal windshield differs from Magnum's rounded teardrop.
    region([[53,53],[75,53],[83,76],[79,100],[65,118],[49,101],[45,76]],24,31,palette.ivory,{edge:palette.ivoryShade});
    region([[56,57],[72,57],[78,73],[75,95],[65,109],[53,97],[50,76]],29,(x,y)=>35-Math.abs(x-64)*.1,palette.glass,{edge:'#464653'});
    surfacePolygon([[55,62],[59,59],[56,83],[53,89]],'#374052');
    region([[58,36],[70,36],[73,50],[55,50]],28,31,palette.red,{edge:palette.ivory});
    // Separate red front fenders with teal chin and yellow/white grille panels.
    const pod=[[21,126],[27,124],[43,138],[48,163],[44,174],[21,171],[17,154]];
    for(const side of [false,true]) {
      region(side?mirror(pod):pod,11,(x,y)=>y<137?29:29-(y-137)*.19,palette.red,{edge:palette.ivory});
      region(side?mirror([[20,159],[44,163],[44,174],[21,171]]):[[20,159],[44,163],[44,174],[21,171]],11,18,palette.green,{edge:palette.ivoryShade});
      const lamp=[[23,136],[28,141],[41,151],[41,157],[31,158],[25,150]];
      surfacePolygon(side?mirror(lamp):lamp,palette.yellow);
      surfacePolygon(side?mirror([[24,142],[29,147],[40,154],[38,158],[29,155]]):[[24,142],[29,147],[40,154],[38,158],[29,155]],palette.silver);
      for(let y=143;y<156;y+=3)topLine(side?100:25,y,side?90:36,y+6,palette.graphite);
    }
    // Sonic's characteristic black/silver low bridge crosses ahead of the central nose.
    region([[32,140],[46,143],[53,150],[75,150],[82,143],[96,140],[94,158],[81,163],[47,163],[34,158]],17,21,palette.graphite,{edge:palette.black});
    surfacePolygon([[35,144],[45,147],[51,154],[77,154],[83,147],[93,144],[91,154],[79,160],[49,160],[37,154]],'#777d7e');
    rect(59,162,10,6,12,15,palette.ivory);
    rollers(palette.red,palette.black);
    // Integrated H-shaped rear wing with tall white end plates.
    for(const x of [25,99])rect(x,21,4,22,29,38,palette.ivory,{edge:palette.ivoryShade});
    region([[22,12],[106,12],[110,30],[18,30]],35,39,palette.red,{edge:palette.ivory});
    rect(18,8,2,31,32,43,palette.ivory,{edge:palette.ivoryShade});
    rect(108,8,2,31,32,43,palette.ivory,{edge:palette.ivoryShade});
    topText('SONIC',43,20,1,palette.ivory);
    topText('SONIC',49,117,1,palette.yellow);
    topText('HS',58,132,1,palette.yellow);
    return finish(['Chassis and rollers','Tires and yellow hubs','White aero shell','Angular cockpit','Red H-tail and endplates']);
  };
}());
