import { z } from "zod";

const words = (limit: number) => z.string().trim().min(1).max(limit);
const integer = (min: number, max: number) => z.number().int().min(min).max(max);
const score = integer(0, 100);
const change = integer(-35, 35);
export const places = z.enum(["campus", "city", "studio", "earth", "court"]);
export const premise = words(600);
function storySchemas(words: (limit: number) => z.ZodString) {
  const move = z.object({
    label: words(160), outcome: words(340), cash: integer(-100000000,100000000),
    health: change, joy: change, skill: change, bond: change,
  });
  const moment = z.object({
    title: words(70), story: words(1600), place: places, location: words(60),
    months: integer(1, 24), person: integer(0,1), choices: z.array(move).length(3),
  });
  const profile = z.object({
    age: integer(0,100), currency: z.enum(["PHP","USD","EUR","JPY","GBP","INR"]),
    savings: integer(-1000000000,1000000000), focus: words(24),
    people: z.array(z.object({ name: words(28), role: words(55) })).length(2),
  });
  const beginning = z.object({ profile, moment });
  return {move, moment, profile, beginning, turn:z.object({via:move,next:moment})};
}
export const {move, moment, profile, beginning, turn} = storySchemas(words);
const decision = move.extend({ recipient: integer(0,1).optional() });

// Keep provider text flexible until we can shorten it. Save files and player input
// still use the strict schemas above. All non-text constraints stay identical.
export const generated = storySchemas(limit => z.string().trim().min(1).describe(`Max ${limit} characters`));

function shorten(text:string, limit:number) {
  if (text.length <= limit) return text;
  const prefix = text.slice(0,limit-1).replace(/[\uD800-\uDBFF]$/, "");
  const sentence = prefix.match(/^.*[.!?。！？](?=\s)/su)?.[0];
  if (sentence && sentence.length >= limit/2) return sentence;
  return (prefix.replace(/\s+\S*$/u,"").trimEnd() || prefix) + "…";
}
const fitted = storySchemas(limit => z.string().trim().min(1).overwrite(text=>shorten(text,limit)));
export const readOpening = fitted.beginning.pipe(beginning);
export const readTurn = fitted.turn.pipe(turn);
export const state = z.object({
  elapsed: integer(0,24000), cash: integer(-1e12,1e12), health: score, joy: score, skill: score,
  bonds: z.array(score).length(2),
});
const point = z.object({
  id: integer(0,999), parent: integer(0,999).nullable(), via: decision.nullable(),
  state, moment, author: z.enum(["local","ai"]),
});
export type Move = z.infer<typeof decision>;
export type Stats = z.infer<typeof state>;
export type Moment = z.infer<typeof moment>;
export type Point = z.infer<typeof point>;
export type Profile = z.infer<typeof profile>;
export type Place = z.infer<typeof places>;
export type Beginning = z.infer<typeof beginning>;

const clamp = (n: number) => Math.max(0, Math.min(100,n));
function initial(bio: Profile): Stats {
  return { elapsed: 0, cash: bio.savings, health: 80, joy: 65, skill: 30, bonds: [55,65] };
}

export function forecast(from: Point, action: Move): Stats {
  const s = from.state;
  return { elapsed: s.elapsed + from.moment.months, cash:s.cash + action.cash,
    health:clamp(s.health + action.health), joy:clamp(s.joy + action.joy),
    skill:clamp(s.skill + action.skill),
    bonds: s.bonds.map((v,i)=>i===(action.recipient ?? from.moment.person) ? clamp(v+action.bond) : v) };
}

function key(label: string) { return label.trim().toLowerCase().replace(/\s+/g," "); }
function unique(m: Moment) { return new Set(m.choices.map(c=>key(c.label))).size === 3; }
export const lifeSchema = z.object({
  version:z.literal(2), prompt:premise, profile, nodes:z.array(point).min(1).max(1000),
  selected:integer(0,999),
}).superRefine((life,ctx) => {
  const fail = () => ctx.addIssue({code:"custom", message:"Invalid life history"});
  if (!life.nodes[life.selected]) return fail();
  const seen = new Set<string>();
  for (const [i,p] of life.nodes.entries()) {
    if (p.id !== i || !unique(p.moment)) return fail();
    if (!i) {
      if (p.parent !== null || p.via || JSON.stringify(p.state)!==JSON.stringify(initial(life.profile))) return fail();
      continue;
    }
    if (p.parent === null || p.parent >= i || !p.via) return fail();
    const parent = life.nodes[p.parent];
    const id = p.parent + "/" + key(p.via.label);
    const offered = parent.moment.choices.find(c=>key(c.label)===key(p.via!.label));
    if (seen.has(id) || (offered && JSON.stringify(offered)!==JSON.stringify(p.via)) ||
      JSON.stringify(p.state)!==JSON.stringify(forecast(parent,p.via))) return fail();
    seen.add(id);
  }
});
export type Life = z.infer<typeof lifeSchema>;

export function birth(prompt: string, start: Beginning, author: Point["author"]): Life {
  return lifeSchema.parse({ version:2, prompt, profile:start.profile, selected:0,
    nodes:[{id:0,parent:null,via:null,state:initial(start.profile),moment:start.moment,author}] });
}
export function pathTo(life: Life, id=life.selected) {
  const path: Point[] = [];
  for (let p: Point | undefined = life.nodes[id]; p; p=p.parent===null?undefined:life.nodes[p.parent]) path.push(p);
  return path.reverse();
}
export function child(life: Life, id: number, label: string) {
  return life.nodes.find(p=>p.parent===id && p.via && key(p.via.label)===key(label));
}
export function alternatives(life: Life, id: number) {
  const options = [...life.nodes[id].moment.choices];
  for (const n of life.nodes) if (n.parent===id && n.via && !options.some(o=>key(o.label)===key(n.via!.label))) options.push(n.via);
  return options;
}
export function participant(life:Life, node:Point) {
  return node.via?.recipient ?? (node.parent===null ? null : life.nodes[node.parent].moment.person);
}
export function historyFor(life: Life, id: number) {
  const path = pathTo(life,id);
  return { prompt:life.prompt, profile:life.profile, state:life.nodes[id].state, current:life.nodes[id].moment,
    memories:life.profile.people.map((_,i)=>path.filter(p=>participant(life,p)===i).slice(-3).map(p=>p.via?.outcome)),
    recent:path.slice(-5).map(p=>({title:p.moment.title,choice:p.via?.label,outcome:p.via?.outcome})) };
}
export type Advance = (context: ReturnType<typeof historyFor>, action: Move | string) => Promise<{ via: Move; next: Moment }>;
export async function take(life: Life, from: number, label: string, generate?: Advance): Promise<Life> {
  const text = words(160).parse(label);
  const prior = child(life,from,text);
  if (prior) return {...life,selected:prior.id};
  const parent = life.nodes[from];
  if (!parent) throw Error("That decision is unavailable.");
  if (life.nodes.length>=1000) throw Error("This life has reached 1,000 moments. Your journal is still available.");
  const offered = parent.moment.choices.find(c=>key(c.label)===key(text));
  const data = generate ? await generate(historyFor(life,from), offered ?? text) : null;
  const via: Move = offered ?? move.parse(data ? {...data.via,label:text} : customMove(text,life.profile));
  if (!offered) {
    const mentioned = life.profile.people.map(p=>p.name.toLowerCase()).map(name=>
      text.toLowerCase().split(/[^\p{L}\p{N}]+/u).includes(name.split(" ")[0]));
    if (mentioned.filter(Boolean).length===1) via.recipient = mentioned.indexOf(true);
  }
  const after = forecast(parent,via);
  const next = data ? moment.parse(data.next) : localMoment(life.prompt,life.profile,after,pathTo(life,from),via);
  if (!unique(next)) throw Error("The scene repeated a choice. Try again or continue locally.");
  const id = life.nodes.length;
  const node = point.parse({ id,parent:from,via,moment:next,state:after,author:data?"ai":"local" });
  return {...life, selected:id, nodes:[...life.nodes,node]};
}

export const examples = [
  "I’m 19 in Manila with ₱100,000. My roommate wants me to leave college and build a startup.",
  "I’m 21 and I want to play professional basketball in Tokyo.",
  "I’m a student in the Philippines. What if a global crisis disrupted everyday life?",
  "I’m moving to London with £800 to become a musician.",
];
export function genre(prompt: string) {
  if (/world war|\bwar\b|crisis|ww\s*(3|iii)|disaster|pandemic/i.test(prompt)) return "earth";
  if (/basketball|nba|athlete|training|sport|football/i.test(prompt)) return "court";
  if (/start.?up|company|business|founder|entrepreneur|billionaire/i.test(prompt)) return "studio";
  if (/student|university|college|school|study/i.test(prompt)) return "campus";
  if (/music|sing|artist|actor|paint|guitar|film/i.test(prompt)) return "arts";
  return "city";
}
type Genre = ReturnType<typeof genre>;
const settings: Record<Genre,[string,string,string,string,string]> = {
  studio:["Venture","Miguel","Roommate and co-founder","Mara","Older sister"],
  campus:["Knowledge","Kai","Lab partner","Bea","Tutor"],
  court:["Technique","Ren","Team captain","Jo","Coach"],
  earth:["Resilience","Lea","Neighbor","Sam","Cousin"],
  arts:["Craft","Alex","Local producer","June","Childhood friend"],
  city:["Expertise","Jay","Former colleague","Noor","Close friend"],
};

export function localStart(prompt:string): Beginning {
  const type = genre(prompt);
  const [focus,a,role,b,other] = settings[type];
  const money = prompt.match(/(PHP|USD|JPY|EUR|GBP|INR|₱|\$|¥|€|£|₹)\s*(\d[\d,]*(?:\.\d+)?)\s*([kKmM])?\b/i);
  const city = prompt.match(/\b(Manila|Cebu|Tokyo|Osaka|London|Paris|Los Angeles|New York|Seoul|Sydney|Berlin|Mumbai|Delhi|Toronto|Singapore)\b/i)?.[0];
  const currency = money?.[1].toUpperCase() ?? (/philippines|manila|cebu/i.test(prompt)?"PHP":/japan|tokyo|osaka/i.test(prompt)?"JPY":/london|england/i.test(prompt)?"GBP":"USD");
  const symbols: Record<string,Profile["currency"]> = {"₱":"PHP","$":"USD","¥":"JPY","€":"EUR","£":"GBP","₹":"INR"};
  const unit = symbols[currency] ?? currency as Profile["currency"];
  const age = prompt.match(/(?:i['’]?m|i am|age[d]?|at)\s+(\d{1,2})\b|\b(\d{1,2})[ -](?:years? old|year-old|yo\b)/i);
  const savings = money ? Math.round(Number(money[2].replaceAll(",",""))*({k:1000,m:1e6}[money[3]?.toLowerCase()]??1)) :
    /no money|broke|no savings/i.test(prompt) ? 0 : budget(unit)*12;
  const bio = profile.parse({ age:Number(age?.[1]??age?.[2]??22), currency:unit, savings:Math.min(savings,1e9),
    focus, people:[{name:a,role},{name:b,role:other}] });
  const first = localMoment(prompt,bio,initial(bio),[]);
  first.location = city ?? (/philippines/i.test(prompt)?"Manila":/japan/i.test(prompt)?"Tokyo":"Home town");
  return {profile:bio,moment:first};
}
function budget(currency:Profile["currency"]) {
  return {PHP:5000,USD:100,GBP:90,EUR:95,JPY:15000,INR:8000}[currency];
}
function make(label:string,outcome:string,cash:number,health:number,joy:number,skill:number,bond:number):Move {
  return {label,outcome,cash,health,joy,skill,bond};
}
function customMove(label:string,bio:Profile):Move {
  const u=budget(bio.currency);
  if (/rest|sleep|break|recover|pause/i.test(label)) return make(label,"You clear your schedule. Your energy returns, though you miss out on a paid shift.",-u,12,7,-1,-2);
  if (/earn|job|work|save|sell/i.test(label)) return make(label,"You find paid work through a friend. The extra cash comes with late evenings.",u*3,-5,-2,3,1);
  if (/negotiate|together|talk|ask|help|family|friend/i.test(label)) return make(label,"A long conversation leads to a small compromise. You leave with someone in your corner.",0,1,5,2,9);
  if (/learn|train|practice|study/i.test(label)) return make(label,"You set aside time for deliberate practice. The early mornings pay off.",-u,-3,3,10,1);
  return make(label,"You test your idea on a small scale. The first attempt costs time and money, but you learn what to change.",-u,-2,2,5,0);
}

export function dateOf(bio:Profile,elapsed:number) {
  const month = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"][elapsed%12];
  return `Age ${bio.age+Math.floor(elapsed/12)} · ${month} ${2027+Math.floor(elapsed/12)}`;
}

function localMoment(prompt:string, bio:Profile, s:Stats, history:Point[], last?:Move): Moment {
  const type = genre(prompt);
  const place:Place = type==="arts" ? "studio" : type;
  const location = history.at(-1)?.moment.location ?? "Home town";
  const u = budget(bio.currency);
  const [a,b]=bio.people.map(p=>p.name);
  function scene(title:string,story:string,choices:Move[],person=0,months=3,environment=place):Moment {
    return {title,story,choices,person,months,place:environment,location};
  }
  if (!last) {
    switch(type) {
      case "studio": return scene("The midnight pitch",`It's 1:13 a.m. ${a} slides a laptop across the table. Two schools want to try your learning app. To launch by September, your roommate wants half your savings and a full-time commitment. ${b} thinks you're rushing.`,[
        make("Go all in with "+a,"You give up your safety net. One school signs on, and the two of you spend most nights fixing bugs.",-Math.floor(Math.max(0,s.cash)/2),-9,8,15,12),
        make("Build on weekends","You keep your routine. A teacher tests the prototype on Saturdays, but the second school moves on.",-u,-3,4,7,4),
        make("Turn down the offer",a+" finds another partner. You take a paid tutoring job and have evenings to yourself.",3*u,6,-4,3,-10),
      ],0,3,/college|student|school/i.test(prompt)?"campus":"studio");
      case "court": return scene("One open spot",`The gym is almost empty when ${a} tells you a scout will attend Saturday’s scrimmage. ${b} had promised you a slower route through the development squad.`,[
        make("Ask for the starting spot","You play through the nerves and earn an invitation to a second tryout. The extra training takes a toll.",-u,-6,9,13,4),
        make("Join the development squad","You miss the scout but gain a steady practice partner and a small stipend.",2*u,3,3,8,8),
        make("Keep your job and train alone","Your savings grow. Without feedback, your progress slows.",4*u,-2,-5,4,-5),
      ],0,1);
      case "earth": return scene("The last class on campus",`The university moves classes online during a fictional international crisis. On the way out, ${a} shows you a list of neighbors who need groceries. ${b} has a spare room outside town.`,[
        make("Stay and organize deliveries","You spend part of your savings on groceries. The neighbors start sharing errands.",-u*2,-4,6,8,13),
        make("Move in with "+b,"Your costs drop. The distance makes it harder to stay involved with the neighborhood.",u,6,-1,3,-3),
        make("Find remote work","You land a short transcription contract and spend long evenings at a borrowed desk.",u*3,-3,2,6,1),
      ],0,1);
      case "campus": return scene("An unexpected scholarship",`${a} sends you a scholarship notice just before the deadline. The application needs a research proposal. ${b} can help, but only tonight.`,[
        make("Write the proposal together","The panel shortlists you. Your sleep suffers during the sprint.",-u,-5,7,11,8),
        make("Submit your own project","The judges ask for a revision. You discover a subject you want to pursue.",0,-2,5,12,-3),
        make("Take a paid campus job","You learn how the department works and earn a steady paycheck.",3*u,3,1,4,2),
      ]);
      case "arts": return scene("A last-minute opening",`${a} calls from a tiny venue. Someone has pulled out of Friday’s showcase. There’s space for your work, but no guarantee anyone will turn up.`,[
        make("Take the entire slot","An uneven debut earns you a small following. The venue costs more than the door receipts.",-u*2,-5,12,11,6),
        make("Share the night with a friend","A packed room brings a modest fee and an invitation to collaborate.",u,1,7,7,10),
        make("Pass and take paid shifts","You save enough for better equipment. The next showcase fills up without you.",u*4,2,-5,2,-5),
      ],0,1);
      default: return scene("The offer expires tonight",`${a} has a place for you on a new project. The catch is a smaller paycheck and an unpredictable schedule. ${b} says you could try it part-time first.`,[
        make("Take the leap","A steep learning curve turns into a promising first assignment. You dip into savings.",-2*u,-4,9,12,9),
        make("Ask for a trial month","The team agrees to a paid trial. You get a clearer picture of the work.",u,-2,5,6,4),
        make("Stick with the familiar","You keep a dependable income. The project goes to a different candidate.",3*u,4,-3,1,-4),
      ]);
    }
  }

  const depth = history.length;
  const person = depth%2;
  const name = bio.people[person].name;
  const past = history.filter((n,i)=>i>0 && (n.via?.recipient ?? history[i-1].moment.person)===person).at(-1);
  const recall = past?.via ? `${name} remembers your decision to “${past.via.label.slice(0,58)}”. ` : "";
  const months = [1,3,6,3,12,6][depth%6];
  const here = (title:string,story:string,options:Move[],environment=place) =>
    scene(title,recall+story,options,person,months,environment);
  if(s.cash < 0 && history.at(-1)?.moment.title!=="A shortfall") return here("A shortfall",`You're below zero. ${name} offers to help you get through the next few months. What do you change first?`,[
    make("Pick up a second job","The extra work makes a dent in the shortfall. There’s little time for anything else.",6*u,-9,-5,2,1),
    make("Share living costs with "+name,"You split bills and chores. Living together brings you closer.",3*u,4,3,1,9),
    make("Sell something valuable","The sale buys time but leaves you missing a piece of your routine.",4*u,0,-6,-2,-1),
  ],"city");
  if(s.health<36 && history.at(-1)?.moment.title!=="Running on empty") return here("Running on empty",`${name} finds you asleep over your notes. A deadline is approaching, and your energy is nearly gone.`,[
    make("Take time off","You cancel a commitment and spend a few weeks resetting.",-u*2,25,8,-2,3),
    make("Ask for backup",name+" takes over some of the work. Sharing the load helps you both.",-u,15,4,3,10),
    make("Scale back the project","You keep the most important task and let the rest go.",0,12,1,5,-2),
  ]);
  const original=history[0].moment.choices.findIndex(c=>c.label===(history[1]?.via??last).label);
  if(depth===1 && original>=0 && history[0].author==="local") {
    if(type==="studio" && original===0) return here("Thirty kids, one login",`Your first school goes live at 8 a.m. By 8:04, thirty kids are sharing a single login. ${b} is a teacher there. She needs an answer before the principal calls.`,[
      make("Go to the school yourself","You spend three days in the back of a classroom. Seeing the problem up close leads to a much simpler sign-in.",-u,-4,7,13,12),
      make("Hire a developer overnight","The fix arrives before the next lesson. You've bought time, at a steep price.",-4*u,4,3,3,6),
      make("Offer a refund","The school accepts. You lose the pilot but earn a candid introduction to another teacher.",-2*u,3,-6,6,4),
    ]);
    if(type==="studio" && original===1) return here("A Saturday deadline",`${b} finds your pilot teacher waiting outside a locked classroom. A weekend demo and a final presentation are booked for the same hour. Neither can move.`,[
      make("Let your partner run the demo","A rough demo still wins the teacher over. Your presentation earns a distinction.",u,1,8,7,6),
      make("Skip the presentation","The teacher signs a short contract. You'll have to repeat a module next term.",3*u,-4,-3,10,-7),
      make("Send a recorded walkthrough","It takes all night to edit, but the teacher now has something she can show her colleagues.",-u,-7,3,9,5),
    ],"campus");
    if(type==="studio" && original===2) return here("An idea of your own",`Your tutoring students keep asking for the same practice sheets. ${b} brings you a secondhand printer. Across town, Miguel’s new team has just launched.`,[
      make("Sell a workbook","Your first batch sells out at the library. A teacher asks for a second edition.",2*u,-2,8,9,9),
      make("Share the sheets for free","A dozen tutors start adapting your lessons and sending ideas back.",-u,2,9,6,12),
      make("Apply for a teaching post","You land a classroom assistant role with regular hours and a reliable salary.",4*u,5,4,7,5),
    ],"campus");
    if(type==="court") return here(["The second tryout","A place in the rotation","The empty gym"][original],
      [`${b} has watched your tape. The scout wants to see you defend a faster player. You have a week to prepare.`,
       `${b} offers you the last spot on the bench. It means traveling with the squad for a month, with no guarantee of playing time.`,
       `${b} offers to unlock the gym before work. A league two towns over is looking for a guard.`][original],[
        make("Commit to the squad","You earn minutes in a close game. Your first assist makes the local highlights.",u,-6,9,13,10),
        make("Work on fundamentals with "+b,"A change to your footwork makes you steadier under pressure.",-u,4,4,10,12),
        make("Try a different team","A local club gives you a starting spot. Your old coach hears it from someone else.",2*u,-1,6,7,-9),
      ]);
    if(type==="earth") return here("The library reopens",`${b} calls from the library. There’s room for a shared classroom, but someone has to organize it. ${original===0?"Your delivery group could help.":original===1?"You would have to commute back into town.":"Your contract overlaps with the opening hours."}`,[
      make("Organize a teaching rota","Four neighbors agree to cover mornings. Children return to a familiar schedule.",-u,-3,8,8,11),
      make("Set up remote lessons","A few borrowed laptops connect families outside the neighborhood.",-2*u,-1,5,12,6),
      make("Take a paid admin shift","Your income steadies. Evening classes have to wait.",2*u,-3,2,3,1),
    ]);
    if(type==="arts") return here("A name on the poster",`${b} spots your name on a poster outside a café. ${original===2?"The organizer assumed you would be free this time.":"Someone recommended you after the showcase."} There’s only a week to prepare.`,[
      make("Debut something unfinished","The audience is quiet until the last minute. Then a stranger asks where they can hear more.",u,-3,9,12,5),
      make("Invite "+b+" onstage","A duet becomes the part of the night that people remember.",u,2,9,6,13),
      make("Ask for a proper fee","The café agrees to a smaller set at twice the original rate.",3*u,4,3,5,0),
    ]);
  }
  if(s.skill>=80 && !history.some(p=>p.moment.title==="Your name on the door")) return here("Your name on the door",`${name} sends you a photo of a new workspace. A group of former collaborators wants you to run it. For the first time you’d be responsible for other people’s livelihoods.`,[
    make("Become the director","You sign your first payroll. The team grows faster than your free time.",8*u,-9,8,6,5),
    make("Share leadership","You split the role with a colleague. Taking a day off is suddenly possible.",4*u,6,5,3,10),
    make("Stay independent","You pass on the title and keep the work you enjoy most.",2*u,8,7,1,-3),
  ],"city");
  const project = {studio:"prototype",campus:"research",court:"training",earth:"neighborhood network",arts:"creative work",city:"career"}[type];
  const trust = s.bonds[person] >= 65 ? "offers to put in a good word" : s.bonds[person]<45 ? "is reluctant to recommend you" : "asks to see a plan first";
  const fee = u*(1+Math.floor(s.skill/25));
  const index = (depth-1+Math.floor(depth/6)+Number(last.bond<0))%6;
  if(index===0) return here("A door opens",`Word of your ${project} reaches a small local group. They need someone to lead a trial. ${name} ${trust}.`,[
    make("Lead the trial",s.skill>=40?"The trial runs smoothly. You earn a fee and an invitation back.":"You stumble through the first meeting. A mentor stays late to help you improve.",s.skill>=40?fee:-u,-4,6,10,3),
    make("Bring "+name+" along","You split the fee and learn what makes the two of you work well together.",u,0,7,5,12),
    make("Take the quieter route","You decline the spotlight and keep a small recurring assignment.",u*2,5,1,2,-3),
  ]);
  if(index===1) return here("Two promises",`Your first public showcase for the ${project} lands on the same weekend as ${name}’s long-planned reunion. You promised to be there.`,[
    make("Show up for "+name,"The weekend restores a friendship. Someone else takes the stage.",-u,5,10,0,14),
    make("Choose the showcase","You gain a new contact and a paid opportunity. A disappointed message waits on your phone.",fee,-4,3,9,-13),
    make("Try to make both","You arrive late to both events, tired but grateful for the time you had.",-u,-7,4,4,3),
  ]);
  if(index===2) return here("A bigger stage",`A group across town offers to sponsor your ${project}. They’ll cover costs if they control the schedule. ${name} wants you to keep your independence.`,[
    make("Sign the agreement","You get a bigger budget and a calendar full of obligations.",fee*2,-7,3,8,-5),
    make("Negotiate a shorter deal","The smaller contract protects your evenings and pays for essentials.",fee,2,5,5,6),
    make("Stay independent","Progress slows, but you get to set the direction yourself.",-u,5,7,6,5),
  ],"city");
  if(index===3) return here("Back to basics",`${name} has found an intensive course that could change the way you approach your ${project}. It costs money and most of your weekends.`,[
    make("Enroll in the course","You come out with a practical skill and a new circle of peers.",-3*u,-3,7,15,3),
    make("Organize a study circle","The group meets at a library. Teaching each other turns out to be surprisingly fun.",0,3,8,8,10),
    make("Teach a beginner class","You earn a fee by turning your experience into a workshop.",fee,-1,3,5,1),
  ],"campus");
  if(index===4) return here("A year worth remembering",`You’ve been focused on your ${project} for a while. ${name} asks what you want to remember about the year ahead.`,[
    make("Make room for adventure","Travel eats into your savings and changes what you want from daily life.",-4*u,5,15,5,8),
    make("Commit to a long project","You finish something difficult. Your diary is full, but you miss a few birthdays.",fee*2,-8,5,12,-8),
    make("Spend the year closer to home","You rebuild a daily routine with the people you care about.",u,11,8,2,12),
  ]);
  return here("The next generation",`Someone new asks how you got started with your ${project}. ${name} suggests turning your experience into something other people can use.`,[
    make("Mentor them","Their questions force you to rethink old habits. You gain a trusted collaborator.",0,2,10,6,9),
    make("Start a small team","You spend money getting organized, then land a shared project.",fee-u*2,-4,8,10,7),
    make("Focus on paid work","You turn down the invitation and take a lucrative assignment.",fee*2,-6,0,3,-4),
  ]);
}
