/* Hand-authored distinct horizontal cross-sections from official Tamiya product photography.
 * Front is +Y; pivot is (64,96). No pixels from the cardboard/background are used. */
(function () {
  'use strict';
  window.createNeoTridaggerModel = function createNeoTridaggerModel() {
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
    // Neo-Tridagger ZMC: three stepped front daggers, flame wheel arches and an amber canopy.
    region([[34,31],[94,31],[105,54],[103,91],[95,117],[105,158],[112,174],[112,182],[16,182],[16,174],[23,158],[33,117],[25,91],[23,54]],2,8,palette.black,{edge:'#0b1117'});
    rect(9,178,110,9,4,8,palette.graphite,{edge:palette.black});
    rect(26,181,76,2,8,9,palette.steel);
    rect(27,30,74,8,3,7,palette.graphite);
    wheels(palette.red,true);
    // Visible blue Super-1 side rails under the low gunmetal shell.
    region([[15,103],[26,101],[35,120],[38,150],[23,151],[15,142]],7,12,palette.blue,{edge:palette.blueDark});
    region(mirror([[15,103],[26,101],[35,120],[38,150],[23,151],[15,142]]),7,12,palette.blue,{edge:palette.blueDark});
    rect(49,40,30,119,7,15,palette.graphite,{edge:palette.black});
    const hull=[[51,32],[77,32],[88,53],[88,82],[94,111],[103,149],[98,164],[79,166],[66,178],[62,178],[49,166],[30,164],[25,149],[34,111],[40,82],[40,53]];
    region(hull,11,(x,y)=>y<102?29:29-(y-102)*.18,palette.gunmetal,{edge:palette.graphite});
    // Low broad hood and paired raised chevron strakes: clearly not the Magnum spear.
    region([[38,108],[90,108],[96,145],[84,160],[66,168],[62,168],[44,160],[32,145]],15,24,palette.gunmetal,{edge:palette.graphite});
    for(const [inset,y,z] of [[0,128,25],[5,140,22]]) {
      const ridge=[[35+inset,y-11],[42+inset,y-12],[46+inset,y+2],[64,y+11],[82-inset,y+2],[86-inset,y-12],[93-inset,y-11],[89-inset,y+8],[64,y+19],[39+inset,y+8]];
      region(ridge,z-3,z,palette.graphite,{edge:palette.black});
      const redline=[[38+inset,y-9],[41+inset,y-9],[44+inset,y+4],[64,y+14],[84-inset,y+4],[87-inset,y-9],[90-inset,y-9],[87-inset,y+7],[64,y+17],[41+inset,y+7]];
      surfacePolygon(redline,palette.red);
    }
    // Three separate long daggers form a broad forked front silhouette.
    region([[57,111],[71,111],[73,144],[68,172],[64,180],[60,172],[55,144]],16,(x,y)=>29-(y-111)*.14,palette.black,{edge:palette.graphite});
    const dagger=[[23,123],[32,119],[43,132],[43,153],[35,177],[21,174],[17,159]];
    for(const side of [false,true]) {
      region(side?mirror(dagger):dagger,11,(x,y)=>27-(y-123)*.1,palette.gunmetal,{edge:palette.black});
      surfacePolygon(side?mirror([[20,165],[36,168],[34,173],[22,171]]):[[20,165],[36,168],[34,173],[22,171]],palette.yellow);
      surfacePolygon(side?mirror([[22,126],[31,124],[40,136],[36,146],[33,139],[28,148],[26,137]]):[[22,126],[31,124],[40,136],[36,146],[33,139],[28,148],[26,137]],palette.red);
      surfacePolygon(side?mirror([[27,139],[30,137],[33,143],[30,151],[28,146],[24,155]]):[[27,139],[30,137],[33,143],[30,151],[28,146],[24,155]],palette.yellow);
    }
    // Sculpted rear quarter panels leave the wheels largely exposed.
    const rear=[[25,33],[43,30],[49,45],[46,70],[43,95],[30,105],[23,90],[20,53]];
    for(const side of [false,true]) {
      region(side?mirror(rear):rear,12,(x,y)=>29-Math.max(0,y-45)*.09,palette.gunmetal,{edge:palette.graphite});
      const fire=[[25,35],[39,34],[43,42],[40,50],[45,58],[38,56],[39,67],[31,61],[28,78],[26,62],[22,56]];
      surfacePolygon(side?mirror(fire):fire,palette.red);
      const core=[[29,44],[33,41],[35,49],[33,56],[36,63],[30,58],[28,67],[28,55]];
      surfacePolygon(side?mirror(core):core,palette.orange);
      const tip=[[30,59],[33,62],[32,69],[29,75],[30,68],[27,71]];
      surfacePolygon(side?mirror(tip):tip,palette.yellow);
      // Turquoise rear vents are the bright details below the canopy shoulders.
      const vent=[[39,65],[47,64],[46,79],[38,83]];
      region(side?mirror(vent):vent,23,27,palette.teal,{edge:palette.black});
      for(let y=68;y<79;y+=4)topLine(side?82:39,y,side?90:46,y,palette.blueDark);
    }
    // Large angular bronze canopy, with a central spine and silver seam.
    region([[54,44],[74,44],[82,61],[85,82],[77,108],[51,108],[43,82],[46,61]],24,31,palette.black,{edge:palette.graphite});
    region([[56,49],[72,49],[78,64],[79,83],[73,102],[55,102],[48,83],[50,64]],28,(x,y)=>36-Math.abs(x-64)*.12,
      (x,y)=>x<63?palette.amberLight:palette.amber,{edge:'#8f7a61'});
    topLine(64,50,64,101,palette.graphite);
    topLine(56,49,72,49,palette.steel);
    region([[58,33],[70,33],[73,44],[55,44]],27,32,palette.black,{edge:palette.graphite});
    rect(59,35,10,5,32,33,palette.graphite);
    // High black single-post rear spoiler, its curled winglets and white ZMC markings.
    rect(59,23,10,21,27,38,palette.black,{edge:palette.graphite});
    region([[22,11],[106,11],[108,30],[20,30]],37,40,palette.gunmetal,{edge:palette.black});
    rect(20,8,3,26,37,43,palette.gunmetal,{edge:palette.graphite});
    rect(105,8,3,26,37,43,palette.gunmetal,{edge:palette.graphite});
    topText('TRIDAGGER',25,16,1,palette.silver);topText('ZMC',82,23,1,palette.ivory);
    rollers(palette.blueLight,palette.teal);
    // Race number and yellow slash on the middle dagger.
    const num=['11111','00001','00001','11111','10000','10000','11111'];
    num.forEach((row,y)=>[...row].forEach((v,x)=>{if(v==='1'){topPixel(61+x,111+y,palette.ivory);topPixel(62+x,112+y,palette.red);}}));
    surfacePolygon([[61,151],[67,155],[65,166],[62,161]],palette.yellow);
    return finish(['Blue chassis and rollers','Tires and red hubcaps','Three-dagger flame shell','Bronze canopy and vents','Black ZMC rear spoiler']);
  };
}());
