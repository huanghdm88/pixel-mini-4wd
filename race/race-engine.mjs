/**
 * Arcade race simulation, independent of DOM and rendering.
 *
 * Track: {length, roadHalf, at(distance): {x,y,angle,curvature?}}. Distances are
 * unwrapped world units; at() is called with wrapped distance. Angle is radians,
 * +X=0 in a Y-down world. Positive offset follows normal (-sin(angle),cos(angle)).
 *
 * createRace(track, carId, {laps=3, autoThrottle=true}) returns a mutable view of
 * the simulation. Call step(seconds,{steer:-1..1,throttle?:0..1,brake:0..1,power?}).
 * Omitted throttle uses autoThrottle; explicit 0 means coast. Call no step while
 * paused. Countdown is excluded from race.time. racers includes player, identified
 * by isPlayer. player.distance is signed, starts on the grid, and stays unwrapped.
 * charge is 0..100. usePower() returns true only when activation succeeds.
 * phase is countdown | racing | finished. result is null until the player finishes.
 * Each racer has a persistent impactId and a decaying impact strength. Skids are
 * capped, world-space tire prints whose startTime uses the race clock.
 */

export const CARS = Object.freeze([
  Object.freeze({ id:'cyclone-magnum', name:'Cyclone Magnum', power:'Cyclone Surge',
    description:'A short turbo jump clears rival cars while keeping Magnum inside the track.', color:'#7185ff',
    top:1.025, acceleration:1.08, grip:.98, powerDuration:2.15 }),
  Object.freeze({ id:'hurricane-sonic', name:'Hurricane Sonic', power:'Hurricane Line',
    description:'Automatically follows the racing line and carries extra speed through corners.', color:'#ff726d',
    top:1, acceleration:1.03, grip:1.12, powerDuration:4.5 }),
  Object.freeze({ id:'neo-tridagger-zmc', name:'Neo-Tridagger ZMC', power:'Canyon Burst',
    description:'Unleashes the strongest acceleration in a short, immediate burst.', color:'#ffb060',
    top:1.015, acceleration:1.04, grip:1.02, powerDuration:2.25 }),
  Object.freeze({ id:'spin-cobra', name:'Spin Cobra', power:'Cobra Weave',
    description:'Knocks rivals aside with an electric boost. Tap left or right for a short surge.', color:'#65d3f4',
    top:.995, acceleration:1.12, grip:1.08, powerDuration:4.8 }),
  Object.freeze({ id:'proto-saber-evolution', name:'Proto-Saber Evolution', power:'Aero Shift',
    description:'A fast-recharging shield absorbs hits and keeps Evolution on its line during the boost.', color:'#b49afd',
    top:1.01, acceleration:1.02, grip:1.04, powerDuration:4.6, powerChargeMultiplier:1.3 }),
]);

const clamp=(value,low=0,high=1)=>Math.min(high,Math.max(low,value));
const ease=t=>t*t*(3-2*t);
const angleDifference=(a,b)=>Math.atan2(Math.sin(a-b),Math.cos(a-b));
const approach=(value,target,rate,dt)=>target+(value-target)*Math.exp(-rate*dt);
const wrap=(distance,length)=>((distance%length)+length)%length;
const finite=(value,fallback=0)=>Number.isFinite(value)?value:fallback;
const hasPower=(racer,kind)=>racer.powerTime>0&&racer.powerKind===kind;
const MAX_SKIDS=1800;
const AI_BASE_PACE=.997;

export function createRace(track, carId, {laps=3,autoThrottle=true}={}) {
  if(!track||typeof track.at!=='function'||!Number.isFinite(track.length)||track.length<=0)
    throw new TypeError('Race track needs a positive length and an at(distance) function.');
  const selected=CARS.find(car=>car.id===carId);
  if(!selected)throw new RangeError('Unknown race car: '+carId);
  const length=track.length,roadHalf=Number.isFinite(track.roadHalf)&&track.roadHalf>0?track.roadHalf:28;
  const totalLaps=Math.max(1,Math.floor(finite(laps,3)));
  const baseSpeed=length/19.3,carLength=Math.min(roadHalf*.66,length*.009),carWidth=roadHalf*.35;
  const wallLimit=Math.max(carWidth*.5,roadHalf-carWidth*.53),finishDistance=totalLaps*length;
  const curvatureProbe=Math.max(length*.0007,roadHalf*.2);
  const contacts=new Map();
  const skids=[];
  let nextAI=0,powerPressed=false;

  function pointAt(distance){
    const point=track.at(wrap(distance,length));
    if(!point||!Number.isFinite(point.x)||!Number.isFinite(point.y)||!Number.isFinite(point.angle))
      throw new TypeError('track.at(distance) must return finite x, y and angle values.');
    let curvature=point.curvature;
    if(!Number.isFinite(curvature)){
      const before=track.at(wrap(distance-curvatureProbe,length));
      const after=track.at(wrap(distance+curvatureProbe,length));
      curvature=angleDifference(after.angle,before.angle)/(curvatureProbe*2);
    }
    return {...point,curvature:finite(curvature)};
  }

  function makeRacer(car,isPlayer,slot){
    const aiIndex=isPlayer?-1:nextAI++;
    const offset=(slot%2?1:-1)*roadHalf*.29;
    return {id:car.id,name:car.name,color:car.color,car,isPlayer,aiIndex,
      distance:-(Math.floor(slot/2)+1)*carLength*1.42,offset,lateralSpeed:0,
      x:0,y:0,angle:0,speed:0,charge:isPlayer?68:35+aiIndex*9,powerTime:0,
      powerKind:null,powerProgress:0,powerActivations:0,lift:0,slipstream:0,
      turnDirection:0,turnBoost:false,turnBoostUntil:0,nextTurnBoostAt:0,
      curvature:0,turn:0,grip:car.grip,wallContact:false,contact:0,
      impact:0,impactAge:1,impactId:0,impactPower:false,impactReceived:false,impactHeading:0,
      impactDrag:0,skidAt:null,
      lap:1,completedLaps:0,lapStartTime:null,bestLap:null,lapTimes:[],finishTime:null,
      aiLane:(aiIndex%3-1)*roadHalf*.43,aiDecisionAt:0,aiPace:AI_BASE_PACE+[.004,-.005,.009,-.012][Math.max(0,aiIndex)]};
  }

  const rivals=CARS.filter(car=>car.id!==selected.id),slots=[0,1,3,4];
  const player=makeRacer(selected,true,2);
  const racers=[player,...rivals.map((car,index)=>makeRacer(car,false,slots[index]))];
  const race={player,racers,phase:'countdown',time:0,countdown:3.2,lap:1,rank:3,laps:totalLaps,
    bestLap:null,result:null,step,usePower:()=>activatePower(player),trackLength:length,
    carLength,carWidth,skids,autoThrottle:Boolean(autoThrottle)};

  function position(racer){
    const p=pointAt(racer.distance);
    racer.curvature=p.curvature;racer.turn=Math.abs(p.curvature)*length/(Math.PI*2);
    racer.x=p.x-Math.sin(p.angle)*racer.offset;
    racer.y=p.y+Math.cos(p.angle)*racer.offset;
    racer.angle=p.angle+Math.atan2(racer.lateralSpeed,Math.max(baseSpeed*.2,racer.speed));
    racer.lap=Math.min(totalLaps,Math.floor(Math.max(0,racer.distance)/length)+1);
  }

  function draftFor(racer){
    let draft=0;
    for(const other of racers){
      if(other===racer||other.finishTime!==null)continue;
      const gap=wrap(other.distance-racer.distance,length);
      if(gap<carLength*.75||gap>carLength*8)continue;
      if(Math.abs(other.lift-racer.lift)>=carLength*.30)continue;
      const width=carWidth*(hasPower(racer,'Cobra Weave')?2.25:1.6);
      const alignment=clamp(1-Math.abs(other.offset-racer.offset)/width);
      draft=Math.max(draft,alignment*clamp(1-(gap-carLength)/(carLength*7)));
    }
    return draft;
  }

  function activatePower(racer){
    if(race.phase!=='racing'||racer.finishTime!==null||racer.charge<100||racer.powerTime>0)return false;
    racer.charge=0;racer.powerTime=racer.car.powerDuration;racer.powerKind=racer.car.power;
    racer.powerProgress=0;racer.powerActivations++;
    return true;
  }

  function powerEffects(racer,dt,turnPressed){
    let speed=1,acceleration=1,grip=racer.car.grip,steering=1,corner=1;
    let racingLine=false;
    racer.lift=0;
    racer.turnBoost=false;
    racer.powerTime=Math.max(0,racer.powerTime-dt);
    if(racer.powerTime>0){
      racer.powerProgress=clamp(1-racer.powerTime/racer.car.powerDuration);
      switch(racer.powerKind){
        case 'Cyclone Surge': {
          speed=1.26;acceleration=1.85;corner=.82;
          const launch=ease(clamp(racer.powerProgress/.10));
          const land=ease(clamp((1-racer.powerProgress)/.18));
          racer.lift=carLength*.86*launch*land;
          break;
        }
        case 'Hurricane Line':
          speed=1.07;acceleration=1.25;grip*=1.9;corner=.13;racingLine=true;break;
        case 'Canyon Burst':
          speed=1.43;acceleration=2.65;break;
        case 'Cobra Weave':
          speed=1.14;acceleration=1.45;steering=1.32;grip*=1.35;
          if(turnPressed&&race.time>=racer.nextTurnBoostAt){
            racer.turnBoostUntil=race.time+.34;
            racer.nextTurnBoostAt=race.time+.55;
          }
          racer.turnBoost=race.time<racer.turnBoostUntil;
          if(racer.turnBoost){speed=1.28;acceleration=2.1;corner=.78;}
          break;
        case 'Aero Shift':
          speed=1.11;acceleration=1.32;grip*=1.15;corner=.86;break;
      }
    }else{racer.powerKind=null;racer.powerProgress=0;}
    racer.grip=grip;
    return {speed,acceleration,grip,steering,corner,racingLine};
  }

  function racingLineTarget(racer){
    const lead=Math.max(carLength*1.6,racer.speed*.19);
    const normalized=distance=>clamp(pointAt(distance).curvature*length/(Math.PI*8),-1,1);
    const {distance}=racer;
    // Move outside on entry and exit and take the inside near the apex.
    const apex=(normalized(distance-lead*.27)+normalized(distance)*2+normalized(distance+lead*.27))*.25;
    const entry=normalized(distance+lead)-apex;
    const exit=normalized(distance-lead)-apex;
    return wallLimit*clamp(apex*.67-entry*.52-exit*.37,-.72,.72);
  }

  function aiInput(racer,dt){
    const ahead=pointAt(racer.distance+carLength*4);
    const turnAhead=Math.abs(ahead.curvature)*length/(Math.PI*2);
    let obstruction=null,nearest=Infinity;
    for(const other of racers){
      if(other===racer)continue;
      const gap=wrap(other.distance-racer.distance,length);
      if(gap<carLength*6&&gap>0&&Math.abs(other.offset-racer.offset)<carWidth*1.6&&gap<nearest){obstruction=other;nearest=gap;}
    }
    if(race.time>=racer.aiDecisionAt){
      let lane=(racer.aiIndex%3-1)*roadHalf*.4;
      // Set up on a different line to overtake; never teleport lateral position.
      if(obstruction){lane=obstruction.offset>0?-roadHalf*.5:roadHalf*.5;}
      else lane+=Math.sin(race.time*.33+racer.aiIndex*1.8)*roadHalf*.1;
      racer.aiLane=clamp(lane,-wallLimit*.78,wallLimit*.78);
      racer.aiDecisionAt=race.time+.55+racer.aiIndex*.07;
    }
    const desiredLateral=clamp((racer.aiLane-racer.offset)*3,-roadHalf*1.5,roadHalf*1.5);
    const centrifugal=-racer.curvature*racer.speed*racer.speed*.19;
    const steer=clamp((desiredLateral*5.5-racer.lateralSpeed*3.5-centrifugal)/(roadHalf*19),-1,1);
    const brake=clamp((turnAhead-3.2)*.045,0,.22);
    if(racer.charge>=100&&racer.powerTime<=0){
      const good=racer.car.power==='Cyclone Surge'?racer.turn<1.1:
        racer.car.power==='Hurricane Line'?turnAhead>.5:
        racer.car.power==='Canyon Burst'?racer.turn>turnAhead*.9:
        racer.car.power==='Cobra Weave'?Boolean(obstruction):racer.slipstream>.18;
      if(good||race.time%9>7.5)activatePower(racer);
    }
    return {steer,throttle:1,brake};
  }

  function registerImpact(racer,strength,heading,powered=false,received=false){
    racer.impact=strength;
    racer.impactAge=0;
    racer.impactId++;
    racer.impactHeading=heading;
    racer.impactPower=powered;
    racer.impactReceived=received;
  }

  function markSkid(racer,brake,outward){
    const cornerLoad=Math.abs(outward)/baseSpeed;
    const slide=Math.abs(racer.lateralSpeed)/roadHalf;
    const turning=racer.turn>1.42&&cornerLoad>.20;
    const strength=clamp((cornerLoad-.16)*.68+Math.max(0,slide-.30)*.29+brake*.58);
    if(racer.speed<baseSpeed*.39||strength<.21||(!turning&&brake<.67)){
      racer.skidAt=null;
      return;
    }
    const spacing=carLength*.35;
    const old=racer.skidAt;
    if(old&&racer.distance-old.distance<spacing)return;
    const stretch=old?clamp(racer.distance-old.distance,spacing,spacing*1.75):spacing;
    const distance=racer.distance-carLength*.24-stretch*.43;
    const point=pointAt(distance);
    const drift=old?Math.atan2(racer.offset-old.offset,racer.distance-old.distance):0;
    for(const side of [-1,1]){
      const offset=clamp(racer.offset+side*carWidth*.40,-roadHalf+2,roadHalf-2);
      skids.push({x:point.x-Math.sin(point.angle)*offset,y:point.y+Math.cos(point.angle)*offset,
        yaw:point.angle+drift,length:stretch*1.12,width:1.4+strength*1.4,strength,startTime:race.time});
    }
    if(skids.length>MAX_SKIDS)skids.splice(0,skids.length-MAX_SKIDS);
    racer.skidAt={distance:racer.distance,offset:racer.offset};
  }

  function advanceRacer(racer,dt,input){
    racer.impact*=Math.exp(-7*dt);
    racer.impactAge+=dt;
    racer.impactDrag*=Math.exp(-4.6*dt);
    const steer=clamp(finite(input.steer),-1,1);
    const turnDirection=Math.abs(steer)>=.5 ? Math.sign(steer) : 0;
    const turnPressed=turnDirection!==0&&turnDirection!==racer.turnDirection&&racer.finishTime===null;
    racer.turnDirection=turnDirection;
    const effects=powerEffects(racer,dt,turnPressed);
    if(racer.finishTime!==null){racer.speed=approach(racer.speed,baseSpeed*.38,1.6,dt);racer.distance+=racer.speed*dt;return;}
    racer.slipstream=draftFor(racer);
    const brake=effects.racingLine&&!racer.isPlayer ? 0 : clamp(finite(input.brake));
    const manualThrottle=input.throttle===undefined ? Number(race.autoThrottle) : clamp(finite(input.throttle));
    const throttle=racer.powerTime>0 ? 1 : manualThrottle;
    const turnPenalty=Math.min(.36,racer.turn*.065)*effects.corner;
    const flying=racer.lift>.45;
    const contactPenalty=1-Math.max(racer.contact*.10,racer.impactDrag);
    const target=baseSpeed*racer.car.top*(racer.isPlayer?1:racer.aiPace)*effects.speed*(1-turnPenalty)
      *(1+racer.slipstream*.075)*(1-brake*.72)*contactPenalty;
    const speedTarget=target*(throttle>.01?(.35+.65*throttle):.12);
    const accel=baseSpeed*(.72*racer.car.acceleration*effects.acceleration*throttle+brake*2.8+.12);
    const change=clamp(speedTarget-racer.speed,-accel*dt,accel*dt);
    racer.speed=Math.max(0,racer.speed+change);
    // Curves push outward. Steering changes the chosen racing line; the centerline
    // heading is not a lane assist and does not cancel this force for the player.
    const outward=-racer.curvature*racer.speed*racer.speed*.19/effects.grip;
    if(effects.racingLine){
      const lineSpeed=clamp((racingLineTarget(racer)-racer.offset)*5,-roadHalf*1.8,roadHalf*1.8);
      racer.lateralSpeed=approach(racer.lateralSpeed,lineSpeed,13,dt);
    }else{
      const lateralAccel=flying?steer*roadHalf*11+outward*.18-racer.offset*7:
        steer*roadHalf*19*effects.steering+outward;
      racer.lateralSpeed+=lateralAccel*dt;
      racer.lateralSpeed*=Math.exp(-(5.5+brake*2)*dt);
    }
    racer.lateralSpeed=clamp(racer.lateralSpeed,-roadHalf*2.8,roadHalf*2.8);
    // Flying cars can move inward from the edge but cannot steer farther out.
    const flightLimit=Math.max(wallLimit*.83,Math.min(Math.abs(racer.offset),wallLimit));
    racer.offset+=racer.lateralSpeed*dt;
    const touchingWall=racer.wallContact;
    racer.wallContact=!flying&&Math.abs(racer.offset)>wallLimit*.94;
    if(flying&&Math.abs(racer.offset)>=flightLimit){
      racer.offset=clamp(racer.offset,-flightLimit,flightLimit);
      if(Math.sign(racer.offset)===Math.sign(racer.lateralSpeed))racer.lateralSpeed=0;
    }
    if(racer.wallContact){
      const edge=clamp((Math.abs(racer.offset)-wallLimit*.94)/(wallLimit*.06));
      if(!touchingWall&&racer.impactAge>.20&&racer.speed>baseSpeed*.26){
        const strength=clamp(Math.abs(racer.lateralSpeed)/(roadHalf*2),.17,.78);
        registerImpact(racer,strength,racer.angle-Math.sign(racer.offset)*Math.PI/2,false,true);
      }
      racer.speed*=Math.exp(-(1.2+edge*2.8)*dt);
      racer.offset=clamp(racer.offset,-wallLimit,wallLimit);
      if(Math.sign(racer.offset)===Math.sign(racer.lateralSpeed))racer.lateralSpeed*=Math.exp(-12*dt);
    }
    racer.contact=Math.max(0,racer.contact-dt*2);
    const clean=Math.abs(racer.offset)<wallLimit*.72&&!racer.wallContact;
    if(racer.powerTime<=0){
      const chargeRate=(4.8+(clean?1.8:0)+racer.slipstream*5)*(racer.car.powerChargeMultiplier??1);
      racer.charge=clamp(racer.charge+dt*chargeRate,0,100);
    }
    const before=racer.distance;
    racer.distance+=racer.speed*dt;
    if(flying)racer.skidAt=null;
    else markSkid(racer,brake,outward);
    if(racer.lapStartTime===null&&before<0&&racer.distance>=0){
      racer.lapStartTime=race.time-dt+(0-before)/Math.max(.0001,racer.distance-before)*dt;
    }
    const completed=Math.min(totalLaps,Math.floor(Math.max(0,racer.distance)/length));
    if(completed>racer.completedLaps){
      const crossing=race.time-dt+(completed*length-before)/Math.max(.0001,racer.distance-before)*dt;
      const lapTime=crossing-(racer.lapStartTime??0);
      racer.lapTimes.push(lapTime);racer.bestLap=Math.min(racer.bestLap??Infinity,lapTime);
      racer.lapStartTime=crossing;racer.completedLaps=completed;
    }
    if(racer.distance>=finishDistance){
      racer.finishTime=race.time-dt+(finishDistance-before)/Math.max(.0001,racer.distance-before)*dt;
    }
  }

  function separateTraffic(dt){
    for(let i=0;i<racers.length;i++)for(let j=i+1;j<racers.length;j++){
      const a=racers[i],b=racers[j];
      if(a.finishTime!==null||b.finishTime!==null)continue;
      const signed=wrap(b.distance-a.distance+length*.5,length)-length*.5;
      const lateral=b.offset-a.offset;
      const key=i*racers.length+j;
      let contact=contacts.get(key);
      const above=Math.abs(a.lift-b.lift)>=carLength*.30;
      if(above||Math.abs(signed)>carLength||Math.abs(lateral)>carWidth){
        if(contact&&(above||Math.abs(signed)>carLength*1.09||Math.abs(lateral)>carWidth*1.10))contact.touching=false;
        continue;
      }
      if(!contact){
        contact={touching:false,time:-Infinity,powerToken:null};
        contacts.set(key,contact);
      }
      const leader=signed>=0?b:a,follower=signed>=0?a:b;
      const side=Math.sign(lateral)||(i%2?-1:1);
      const overlap=1-Math.abs(lateral)/carWidth;
      const closingSpeed=follower.speed-leader.speed;
      const shieldA=hasPower(a,'Aero Shift'),shieldB=hasPower(b,'Aero Shift');
      const shieldFollower=follower===a ? shieldA : shieldB;
      const shieldLeader=leader===a ? shieldA : shieldB;
      const cobra=hasPower(a,'Cobra Weave') ? a : hasPower(b,'Cobra Weave') ? b : null;
      const attacker=cobra??follower,defender=attacker===a?b:a;
      const shieldAttacker=attacker===a?shieldA:shieldB;
      const shieldDefender=defender===a?shieldA:shieldB;
      const powered=Boolean(cobra)||(follower.powerTime>0&&closingSpeed>-baseSpeed*.05&&overlap>.19);
      const token=powered?attacker.id+':'+attacker.powerActivations:null;
      const newPower=powered&&token!==contact.powerToken;
      if((!contact.touching||newPower)&&race.time-contact.time>.20){
        const sideClosing=Math.max(0,side*(a.lateralSpeed-b.lateralSpeed));
        const closing=Math.max(0,closingSpeed)*.66+sideClosing*.48;
        const strength=clamp(.15+closing/(baseSpeed*.58)+overlap*.24,.17,.92);
        const recoil=roadHalf*(.27+strength*.74);
        if(!shieldA)a.lateralSpeed-=side*recoil*(cobra===a ? .52 : 1);
        if(!shieldB)b.lateralSpeed+=side*recoil*(cobra===b ? .52 : 1);
        if(powered){
          const defenderSide=defender===b?side:-side;
          if(!shieldDefender){
            const shove=cobra?1.86+strength*1.36:.77+strength*.84;
            defender.lateralSpeed+=defenderSide*roadHalf*shove;
            defender.speed*=.84-strength*.075;
            defender.impactDrag=Math.max(defender.impactDrag,.20+strength*.15);
          }
          if(!shieldAttacker)attacker.speed*=cobra ? .985 : .94;
          registerImpact(defender,strength+.40,defender.angle+defenderSide*Math.PI/2,true,true);
          registerImpact(attacker,strength*.65,attacker.angle-defenderSide*Math.PI/2,true,shieldAttacker);
          contact.powerToken=token;
        }else{
          const transfer=Math.max(0,closingSpeed)*(.24+overlap*.12);
          if(!shieldFollower)follower.speed=Math.max(0,follower.speed-transfer-baseSpeed*strength*.052);
          if(!shieldLeader)leader.speed+=Math.min(Math.max(0,baseSpeed*1.34-leader.speed),transfer*.52);
          registerImpact(a,strength,a.angle-side*Math.PI/2,false,a===leader||shieldA);
          registerImpact(b,strength,b.angle+side*Math.PI/2,false,b===leader||shieldB);
        }
        contact.time=race.time;
      }
      contact.touching=true;
      // Sustained bodywork contact is a scrape. The initial impulse supplies the bounce.
      const friction=cobra===follower ? .23 : 1;
      const push=carWidth*overlap*.5*(1-Math.exp(-14*dt));
      if(!shieldA){
        a.contact=clamp(a.contact+dt*overlap*(a===follower?4.6*friction:3.1));
        a.offset=clamp(a.offset-side*push,-wallLimit,wallLimit);
      }
      if(!shieldB){
        b.contact=clamp(b.contact+dt*overlap*(b===follower?4.6*friction:3.1));
        b.offset=clamp(b.offset+side*push,-wallLimit,wallLimit);
      }
      // Cap overlapping chassis travel without moving the leading car forward.
      const minimumGap=carLength*(cobra===follower ? .47 : .69);
      if(!shieldFollower&&Math.abs(signed)<minimumGap&&overlap>.35){
        follower.distance-=minimumGap-Math.abs(signed);
      }
    }
  }

  function updateRace(){
    for(const racer of racers)position(racer);
    race.rank=1+racers.filter(racer=>racer!==player&&
      (racer.finishTime!==null&&(player.finishTime===null||racer.finishTime<player.finishTime)||
       racer.finishTime===null&&player.finishTime===null&&racer.distance>player.distance)).length;
    race.lap=player.lap;race.bestLap=player.bestLap;
    if(player.finishTime!==null){
      race.phase='finished';race.result={rank:race.rank,time:player.finishTime,bestLap:player.bestLap};
    }
  }

  function step(dt,input={}){
    dt=clamp(finite(dt),0,.05);
    if(dt===0||race.phase==='finished')return race;
    if(race.phase==='countdown'){
      race.countdown=Math.max(0,race.countdown-dt);
      if(race.countdown>0)return race;
      race.phase='racing';
    }
    race.time+=dt;
    if(input.power&&!powerPressed)activatePower(player);
    powerPressed=Boolean(input.power);
    for(const racer of racers){position(racer);advanceRacer(racer,dt,racer===player?input:aiInput(racer,dt));}
    separateTraffic(dt);updateRace();return race;
  }

  updateRace();return race;
}
