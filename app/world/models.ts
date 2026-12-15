import type { Place } from "../../lib/life";

export type Part = { color: string; pos: number[]; scale: number[]; rot: number[] };
export type Model = Record<"block" | "leaf" | "pole" | "cone", Part[]>;
const ivory = "#fff2d1", stone = "#e2bf88", tile = "#d65335", teal = "#165465", dark = "#253947";
const wood = "#ad663c", glass = "#76c6cb", grass = "#88c579", sun = "#ffbf45";

export function buildModel(world: Exclude<Place, "earth">, month: number, hours: number, progress: number, healthy: boolean) {
  const parts: Model = { block: [], leaf: [], pole: [], cone: [] };
  const shape = (kind: keyof Model) => (color: string, x: number, y: number, z: number,
    w: number, h: number, d: number, ry = 0, rx = 0, rz = 0) =>
    parts[kind].push({ color, pos: [x,y,z], scale: [w,h,d], rot: [rx,ry,rz] });
  const box = shape("block"), leaf = shape("leaf"), pole = shape("pole"), cone = shape("cone");
  function tree(x: number, z: number, s = 1, variant = 0) {
    pole(wood,x,.56*s,z,.13*s,1.1*s,.13*s);
    const colors = ["#267f64","#6eac46","#eda843","#329870","#9aca56"];
    const color = colors[variant % colors.length];
    if (variant % 3 === 0) {
      cone(color,x,1.18*s,z,.65*s,1.4*s,.65*s);
      cone(color,x,1.72*s,z,.51*s,1.25*s,.51*s);
    } else {
      leaf(color,x,1.36*s,z,.67*s,.92*s,.63*s);
      leaf(color,x-.32*s,1.16*s,z+.17*s,.5*s,.54*s,.5*s);
      leaf(color,x+.35*s,1.51*s,z-.12*s,.46*s,.59*s,.48*s);
    }
  }
  function figure(x: number, z: number, color: string) {
    for (const sign of [-1,1]) box(dark,x+sign*.065,.13,z,.09,.26,.11);
    pole(color,x,.34,z,.16,.29,.14);
    leaf("#c7865a",x,.59,z,.13,.14,.13);
    leaf(dark,x,.67,z-.02,.14,.1,.14);
  }
  function lamp(x: number,z: number) {
    pole(teal,x,.55,z,.035,1.1,.035);
    pole(teal,x,.1,z,.085,.2,.085);
    leaf("#fff7b5",x,1.2,z,.14,.18,.14);
    cone(teal,x,1.41,z,.18,.13,.18);
  }
  function plant(x: number,z: number,base = 0) {
    pole(tile,x,base+.18,z,.23,.36,.23);
    for (let i=0;i<6;i++) {
      const a = i*Math.PI/3;
      leaf(i%2 ? "#329765" : "#88c649",x+.18*Math.sin(a),base+.58,z+.18*Math.cos(a),.12,.43,.09,a,.52);
    }
  }
  // Layered plinth and courtyard.
  box("#284d47",0,-.61,0,8.55,.22,7.15);
  box("#bf9063",0,-.35,0,8.8,.38,7.4);
  box(world === "studio" ? "#deaa73" : grass,0,-.1,0,8.88,.22,7.48);
  if (world === "court") {
    box("#137f84",0,.05,0,8.2,.09,5.25);
    box("#e88849",0,.1,0,7.6,.04,4.6);
    box(ivory,0,.13,0,.045,.02,4.6);
    for(const sign of [-1,1]) {
      box(ivory,0,.13,sign*2.29,7.65,.02,.05);
      box(ivory,3.8*sign,.13,0,.05,.02,4.62);
      box(tile,2.9*sign,.14,0,1.75,.035,1.8);
      pole(teal,3.97*sign,1.05,0,.075,2.1,.075);
      box(ivory,3.77*sign,2,0,.1,1.05,1.58);
      box(tile,3.7*sign,1.94,0,.07,.44,.64);
      pole(tile,3.46*sign,1.78,0,.26,.07,.26);
      pole(ivory,3.46*sign,1.66,0,.19,.22,.19);
      tree(3.67*sign,-3.06,1.13,1);
      lamp(3.89*sign,3.13);
    }
    pole(ivory,0,.14,0,.8,.03,.8);
    pole("#e88849",0,.17,0,.73,.03,.73);
    for(let i=0;i<3;i++)box(wood,0,.19+i*.24,-2.7-i*.29,5.9,.21,.34);
    for(let i=0;i<Math.min(progress,9);i++)figure(-2.47+i*.6,-2.47,i%2?teal:sun);
    for(const x of [-2,-1,1,2]) figure(x,Math.sin(x),x<0?teal:sun);
    leaf(tile,.68,.42,1,.19,.19,.19);
  } else if (world === "campus") {
    box("#f3d9a4",0,.028,2.2,8.85,.05,.85);
    box("#f3d9a4",0,.03,2,1.54,.052,3.42);
    for (const side of [-1,1]) {
      const x=side*1.9;
      box(ivory,x,1.19,-1,2.65,2.38,2.82);
      for (const y of [.16,1.23,2.35]) box(stone,x,y,-1,2.78,.15,2.96);
      for (const y of [.72,1.78]) {
        for (const i of [-1,0,1]) {
          const wx=x+i*.74;
          box(teal,wx,y,.425,.43,.68,.08);
          box(glass,wx,y+.08,.47,.34,.44,.03);
          box(ivory,wx,y+.08,.5,.035,.5,.025);
          box(stone,wx,y-.36,.49,.55,.09,.17);
          box(teal,side*3.235,y,-1+i*.79,.05,.66,.43);
          box(glass,side*3.27,y+.06,-1+i*.79,.03,.46,.33);
        }
      }
      for (const sign of [-1,1]) {
        box(tile,x,2.83,-1+sign*.8,2.94,.15,1.88,0,sign*.45);
        for(let i=-5;i<=5;i++) box("#eb7048",x+i*.26,2.9,-1+sign*.8,.044,.05,1.86,0,sign*.45);
      }
      for(let i=0;i<4;i++) box(ivory,x,2.45+i*.17,-1,2.64,.18,2.8-i*.65);
      box("#b7462b",x,3.29,-1,2.98,.14,.16);
      for(const i of [-1,1]) {
        box("#32895d",x+i*.48,.23,.8,.92,.43,.46);
        for(let k=-1;k<=1;k++) leaf(month>=3 ? sun : "#fb9487",x+i*.48+k*.24,.47,.8,.09,.1,.1);
      }
    }
    box("#f4d18c",0,2.02,-.43,1.79,4.04,2.3);
    box(ivory,0,3.12,-.43,1.95,.14,2.47);
    box(ivory,0,4.04,-.43,2.04,.17,2.55);
    cone(teal,0,4.59,-.43,1.56,1.05,1.84,Math.PI/4);
    pole(sun,0,5.34,-.43,.045,.68,.045);
    box(month>=3 ? sun : tile,.32,5.57,-.43,.62,.31,.05);
    pole(teal,0,3.58,.74,.39,.1,.39,0,Math.PI/2);
    pole(ivory,0,3.58,.804,.32,.05,.32,0,Math.PI/2);
    box(dark,0,3.685,.84,.04,.23,.02);
    box(dark,.086,3.58,.84,.2,.04,.02);
    box(teal,0,1.37,.74,1.21,2.15,.12);
    box(wood,0,.91,.82,.92,1.3,.08);
    box(sun,0,.91,.88,.035,1.3,.05);
    for (const x of [-.74,.74]) pole(ivory,x,1.45,1.07,.125,2.31,.125);
    box(ivory,0,2.63,.98,2.04,.19,.9);
    for (let i=0;i<3;i++) box(ivory,0,.06+i*.1,1.55-i*.19,1.92,.12,.42);
    for(const side of [-1,1]) {
      tree(side*3.7,-2.6,1.38,3);
      tree(side*3.73,.21,1.05,side<0?1:2);
      tree(side*3.58,3,.78,3);
      tree(side*2.61,3.17,.64,4);
      lamp(side*1.39,1.58);
      for (const z of [2.9,3.08]) box(wood,side*1.64,.29,z,1.06,.1,.14);
      for (const x of [-.37,.37]) box(teal,side*1.64+x,.13,3,.08,.28,.38);
    }
    figure(.28,2.22,tile); figure(-.36,2.48,teal);
    for(let i=0;i<month;i++) figure((i%2?1:-1)*(1.96+Math.floor(i/2)*.45),2.04+i%2*.27,i%2 ? sun : teal);
  } else if (world === "studio") {
    for(let i=-8;i<=8;i++) box("#bc895d",i*.52,.022,0,.02,.02,7.4);
    box("#fbebcc",0,1.9,-3.55,8.86,3.8,.22);
    box("#c6ded4",-4.32,1.9,0,.22,3.8,7.45);
    box(wood,0,3.85,-3.55,8.9,.12,.26);
    box(wood,-4.32,3.85,0,.26,.12,7.45);
    for(const x of [-2.7,-1.1,.5]) {
      box(teal,x,2.27,-3.41,1.5,2.41,.15);
      box("#9bdeeb",x,2.27,-3.29,1.36,2.25,.12);
      box(ivory,x,2.47,-3.2,1.38,.09,.09);
    }
    box(wood,2.75,2.25,-3.39,2.48,1.91,.14);
    box(ivory,2.75,2.25,-3.29,2.31,1.75,.08);
    for(let i=0;i<Math.min(15,3+progress);i++) box([sun,tile,"#54b6ad"][i%3],1.94+i%5*.4,2.82-Math.floor(i/5)*.45,-3.22,.31,.33,.04,0,0,i%2*.12);
    box("#318579",.3,.045,.25,5.1,.06,5.6);
    box("#55afa1",.3,.08,.25,4.84,.025,5.34);
    function desk(x: number,z: number) {
      for (const dx of [-.88,.88]) box(teal,x+dx,.54,z,.11,1,.88);
      box("#f6c681",x,1.07,z,2.23,.16,1.15);
      box(dark,x,1.45,z-.16,.13,.72,.13);
      box(dark,x,1.78,z-.18,1.26,.8,.13);
      box("#519cbe",x,1.78,z-.1,1.14,.68,.04);
      for(let i=0;i<4;i++) box(i%2?ivory:sun,x-.19,1.97-i*.12,z-.07,.42+i%2*.13,.05,.04);
      box(ivory,x,1.18,z+.26,.85,.05,.29);
      pole(tile,x+.82,1.29,z+.13,.12,.29,.12);
      pole(dark,x,.46,z+.96,.09,.75,.09);
      box("#df643d",x,.79,z+.95,.85,.2,.77);
      box(tile,x,1.21,z+1.34,.85,1,.19);
    }
    desk(-1.56,-1.51);
    if(progress>=3) desk(1.6,-1.51);
    if(progress>=7) desk(.2,1.13);
    box("#e68f3d",-3.45,.48,1.5,1.35,.84,3.3);
    box(sun,-3.96,1.1,1.5,.35,.85,3.3);
    for(const z of [.61,1.5,2.39]) box("#ffd268",-3.27,.92,z,.93,.2,.84);
    for(const y of [1.85,2.84]) {
      box(wood,-3.94,y,-1.28,.64,.1,3.4);
      for(let i=0;i<9;i++) box([tile,teal,sun,ivory][i%4],-3.96,y+.32,-2.64+i*.28,.46,.5+i%3*.06,.23);
    }
    plant(3.61,-2.71); plant(-3.71,3.2); plant(3.68,2.87);
    for(let i=0;i<3;i++) {
      const x=2.8+i*.35;
      box(wood,x,.43,1.45,.32,.84,.7);
      box(i%2?ivory:teal,x,.89,1.45,.3,.1,.62);
    }
  } else {
    box("#5b7174",0,.04,1.72,8.85,.09,1.52);
    for(let i=-4;i<=4;i++) box(ivory,i,.096,1.72,.49,.02,.07);
    for(const z of [.85,2.6]) box(ivory,0,.055,z,8.84,.12,.25);
    function tower(x: number,z: number,h: number,w: number,c: string) {
      box(c,x,h/2,z,w,h,1.68);
      box(ivory,x,h,z,w+.13,.15,1.81);
      box("#78989b",x,h+.25,z,w*.61,.39,1.1);
      for(let i=0;i<Math.floor(h/.64);i++) for(const d of [-1,0,1]) {
        const shade = (i+d+month)%4===0 && healthy ? "#ffd674" : teal;
        box(shade,x+d*w*.28,.4+i*.64,z+.85,w*.2,.35,.045);
        box(shade,x+w*.5,.4+i*.64,z+d*.46,.047,.35,.27);
      }
    }
    tower(-3,-2.36,3.43,1.68,ivory);
    tower(-.86,-2.39,4.65+month*.14,1.98,"#7dc3bb");
    tower(1.3,-2.36,2.97,1.92,"#f69564");
    tower(3.22,-2.35,3+Math.min(progress*.19,1.6),1.53,"#598698");
    tower(-2.21,-.31,1.84,2.38,"#f2bd59");
    tower(.02,-.28,2.68,1.77,ivory);
    tower(2.5,-.3,1.68,2.36,"#da785b");
    for(let i=0;i<Math.min(4,1+Math.floor(hours/10));i++) {
      const x=-3+i*2,z=1.44+i%2*.59;
      box(i%2 ? sun : tile,x,.36,z,1.14,.34,.53);
      box(glass,x,.63,z,.64,.26,.5);
      for(const s of [-1,1]) pole(dark,x+.34*s,.23,z,.16,.59,.16,0,Math.PI/2);
    }
    for(let i=0;i<6;i++) tree(-3.84+i*1.52,3.18,.57+i%2*.19,i%3);
    lamp(1.26,.83); lamp(-3.79,.83); figure(.54,2.84,tile);
  }
  return parts;
}
