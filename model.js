/* Hand-authored horizontal cross-sections from the supplied Cyclone Magnum photo.
 * Front is +Y; pivot is (64,96). No pixels from the cardboard/background are used. */
(function () {
  'use strict';
  window.createMagnumModel = function createMagnumModel() {
    const width=128, height=192, maxZ=43;
    const palette={blue:'#26348d',blueLight:'#4454b6',blueDark:'#171f57',
      ivory:'#e9e7d1',ivoryShade:'#b7b9ae',red:'#bd303a',redDark:'#82262d',
      yellow:'#f7d637',orange:'#ee8d39',black:'#151a20',rubber:'#242930',
      graphite:'#3e454c',steel:'#9bacae',silver:'#d2dbd4',glass:'#111a25',
      glassLight:'#344c62',gold:'#b4a04a'};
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
    // Low reinforced chassis and the front bumper, visible through the shell's cutouts.
    region([[35,31],[93,31],[106,53],[101,87],[94,109],[94,154],[111,173],[111,181],[17,181],[17,173],[34,154],[34,109],[27,87],[22,53]],2,7,palette.black,{edge:'#0b1117'});
    rect(10,178,108,9,4,8,palette.graphite,{edge:palette.black});
    rect(19,182,90,3,8,9,palette.black);
    rect(27,178,74,2,9,9,palette.steel);
    rect(49,176,30,6,8,11,palette.black);
    rect(53,177,22,2,11,11,palette.graphite);
    rect(26,30,76,8,3,7,palette.graphite,{edge:palette.black});
    // Axles, four independent cylindrical tires, and exposed central drivetrain.
    for(const y of [53,140])rect(13,y-2,102,4,9,12,palette.steel,{edge:palette.graphite});
    rect(51,44,26,103,5,13,palette.graphite,{edge:palette.black});
    for(const cy of [53,140])for(const cx of [17,111]) {
      const radius=14,centerZ=14;
      for(let z=0;z<=28;z++) {
        const half=Math.sqrt(Math.max(0,radius*radius-(z-centerZ)**2));
        if(half<.5)continue;
        for(let x=cx-7;x<=cx+7;x++)for(let y=Math.ceil(cy-half);y<=Math.floor(cy+half);y++) {
          const shoulder=Math.abs(x-cx)>5;
          const tread=((y+Math.floor(z/3))%5===0);
          let c=shoulder?'#121920':tread?'#3a4146':palette.rubber;
          if(z>24&&!shoulder)c=tread?'#535b60':'#343a40';
          voxels[z][y*width+x]=rgba(c,shoulder?.83:1);
        }
      }
      // A narrow rim shows on each outer side at the axle height.
      for(const x of [cx-7,cx+7])for(let z=9;z<=19;z++)for(let y=cy-4;y<=cy+4;y++)
        if((z-14)**2+(y-cy)**2<=23)voxels[z][y*width+x]=rgba((z-14)**2+(y-cy)**2<5?palette.black:palette.blueDark);
    }
    // Shocks, motor covers and front suspension strips under the V nose.
    for(const x of [43,75]) {
      rect(x,43,10,34,12,21,palette.black,{edge:palette.graphite});
      rect(x+1,43,8,4,21,22,palette.steel);
      rect(x+1,52,8,3,21,22,palette.steel);
      rect(x+1,63,8,3,21,22,palette.steel);
    }
    for(const x of [41,73])for(let y=136;y<171;y+=6) {
      rect(x,y,14,4,8,13,palette.ivoryShade,{edge:palette.graphite});
      rect(x,y,14,1,13,13,palette.silver);
    }
    // Main shell: a continuous upper body tapering to the long central point.
    const hull=[[52,32],[76,32],[81,50],[88,72],[91,94],[86,117],[76,145],[66,171],[62,171],[52,145],[42,117],[37,94],[40,72],[47,50]];
    function hullTop(x,y) {
      const center= y<67?27:y<104?27:27-(y-104)*.18;
      const taper=Math.min(3,Math.abs(x-64)*.105);
      return center-taper;
    }
    function hullColor(x,y) {
      if(y<60&&x>58&&x<70)return palette.blue;
      if(y>=94) {
        const half=Math.max(1,(171-y)*.24);
        if(Math.abs(x-64)<half*.68)return palette.blue;
        if(y>110&&y<151&&Math.abs(x-64)>half*.8&&Math.abs(x-64)<half*1.25)return palette.red;
      }
      return palette.ivory;
    }
    region(hull,11,hullTop,hullColor,{edge:palette.graphite});
    // Cobalt canopy frame sweeps around the dark cockpit into the central spear.
    region([[56,55],[72,55],[80,76],[80,96],[72,111],[65,119],[57,111],[48,95],[49,76]],23,
      (x,y)=>29-Math.abs(x-64)*.08,
      (x,y)=>Math.abs(x-64)>12?palette.blueLight:palette.blue,{edge:palette.ivoryShade});
    // A tapered black canopy, with the high point toward the rear.
    const canopy=[[60,60],[69,59],[74,67],[76,81],[72,96],[65,108],[59,102],[53,87],[53,73],[56,65]];
    region(canopy,27,(x,y)=>30+5*Math.max(0,1-((x-64)/13)**2-((y-79)/30)**2),
      (x,y,z,h)=>x<57&&y<89?palette.glassLight:palette.glass,{edge:'#182a36'});
    // Small framed intake behind the windshield.
    region([[60,35],[68,35],[72,49],[69,55],[59,55],[56,49]],26,30,palette.ivoryShade,{edge:palette.ivory});
    region([[61,37],[67,37],[69,49],[59,49]],30,31,palette.blueDark,{edge:palette.graphite});
    // Raised rear side fenders: ivory flashes, blue shoulders, red lightning graphics.
    const rearFender=[[27,35],[35,30],[45,37],[44,65],[47,84],[39,100],[26,92],[23,74],[22,48]];
    for(const side of [false,true]) {
      const pts=side?mirror(rearFender):rearFender;
      region(pts,12,(x,y)=>y<45?28:y<82?27:23,
        (x,y)=>{
          const xx=side?128-x:x;
          if(xx<27||y<39)return palette.blue;
          return palette.ivory;
        },{edge:palette.graphite});
      const flash=[[26,42],[30,38],[34,44],[39,38],[43,40],[36,53],[31,49],[28,55],[26,51]];
      region(side?mirror(flash):flash,28,28,palette.red);
      const bolt=[[26,58],[39,63],[31,64],[37,75],[28,70],[32,83],[26,77]];
      region(side?mirror(bolt):bolt,27,27,palette.red);
      for(let y=61;y<82;y+=8) {
        const x=side?88:26;rect(x,y,14,2,28,28,palette.black);
      }
    }
    // Broad front aero pods: the distinctive blue plates and warm inset chevrons.
    const pod=[[20,128],[26,126],[46,145],[50,171],[44,177],[21,173],[17,159]];
    for(const side of [false,true]) {
      const pts=side?mirror(pod):pod;
      region(pts,11,(x,y)=>26-(y-128)*.11,palette.blue,{edge:palette.blueDark});
      const yellow=[[23,133],[27,140],[36,154],[44,161],[44,167],[28,165],[23,153]];
      region(side?mirror(yellow):yellow,23,(x,y)=>27-(y-128)*.11,palette.yellow,{edge:palette.gold});
      const hot=[[25,135],[30,143],[38,154],[32,154],[26,146]];
      region(side?mirror(hot):hot,26,26,palette.red);
      const edge=side?mirror([[19,132],[21,131],[21,159],[26,171],[23,171],[19,159]]):[[19,132],[21,131],[21,159],[26,171],[23,171],[19,159]];
      region(edge,22,22,palette.blueLight);
    }
    // Four corner guide rollers, the front pair large and visibly cobalt.
    for(const [cx,cy,r] of [[8,178,7],[120,178,7],[15,94,5],[113,94,5]]) {
      disk(cx,cy,r+1,5,8,palette.black,{edge:'#0b1117'});
      disk(cx,cy,r,9,10,cy>150?palette.blue:palette.graphite,{edge:palette.graphite});
      disk(cx,cy,r-2,10,11,cy>150?palette.blueLight:palette.black,{edge:palette.blueDark});
      disk(cx,cy,2,11,12,palette.steel,{edge:palette.graphite});
      for(let n=0;n<4;n++) {
        const a=n*Math.PI/2+.4;
        disk(Math.round(cx+Math.cos(a)*(r-3)),Math.round(cy+Math.sin(a)*(r-3)),1,11,11,palette.black);
      }
    }
    // Rear wing pylons rise from the shell. The wing stays detached above the tires.
    for(const x of [43,81]) {
      region([[x,22],[x+4,22],[x+4,43],[x,43]],23,35,palette.ivoryShade,{edge:palette.graphite});
      rect(x+1,24,2,15,35,36,palette.ivory);
    }
    region([[20,9],[108,9],[111,28],[17,28]],35,38,palette.blue,{edge:palette.ivoryShade});
    rect(20,10,88,2,38,39,palette.blueLight);
    // Upright end plates are true thin longitudinal volumes, not a baked image.
    rect(17,5,2,29,34,43,palette.ivory,{edge:palette.ivoryShade});
    rect(109,5,2,29,34,43,palette.ivory,{edge:palette.ivoryShade});
    topText('MAGNUM',29,16,2,palette.yellow);
    // Pixel lettering on the main spear and its small yellow badge.
    topText('MAGNUM',47,122,1,palette.yellow);
    const badge=['0011100','0111110','1100100','0101100','0011110','0110100','1001110','0010010','0100010'];
    badge.forEach((row,y)=>[...row].forEach((c,x)=>{if(c==='1')topPixel(61+x,134+y,palette.yellow);}));
    topLine(59,117,65,112,palette.yellow);topLine(65,112,69,114,palette.yellow);
    // A few controlled body highlights reinforce the long V and the blue flares.
    topLine(42,105,62,166,palette.ivory);
    topLine(86,105,66,166,palette.ivory);
    topLine(28,40,28,52,palette.ivory);
    topLine(100,40,100,52,palette.ivory);
    const slices=[];
    for(let z=0;z<=maxZ;z++) {
      const canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;
      const c=canvas.getContext('2d'),pixels=c.createImageData(width,height);
      new Uint32Array(pixels.data.buffer).set(voxels[z]);c.putImageData(pixels,0,0);
      slices.push({z,part:z<9?'Chassis and rollers':z<16?'Tires and suspension':z<27?'Aero bodywork':z<35?'Cockpit':z<40?'Magnum rear wing':'Wing end plates',canvas});
    }
    return {slices,width,height,maxZ,palette,partNames:['Chassis and rollers','Tires and suspension','Aero bodywork','Cockpit','Magnum rear wing','Wing end plates']};
  };
}());
