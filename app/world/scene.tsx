import { useEffect, useLayoutEffect, useMemo, useRef, type RefObject } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { CubicBezierLine } from "@react-three/drei/core/CubicBezierLine";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { Color, Group, InstancedMesh, Object3D, Vector3, type OrthographicCamera, PCFShadowMap, NoToneMapping } from "three";
import { lineage, worldAt, type Game } from "../../lib/simulation";
import { buildModel, type Model, type Part } from "./models";
import Globe from "./globe";
import { pathTo, type Life } from "../../lib/life";

function renderGraph(source: Game | Life) {
  const nodes = source.version===1 ? source.nodes.map(n => ({
    ...n, world:worldAt(source,n.id),
    progress:Math.round(lineage(source,n.id).reduce((sum,p)=>sum+(p.incoming?.type==="choose"?p.hours:0),0)/18),
  })) : source.nodes.map(n => ({
    id:n.id,parent:n.parent,world:n.moment.place,progress:Math.round(n.state.skill/6),
    month:Math.min(6,Math.floor(n.state.elapsed/2)),hours:Math.round(n.state.joy/2),balance:n.state.cash,
    choices:n.moment.choices,label:n.via?.label??n.moment.title,title:n.moment.title,
  }));
  const path=source.version===1?lineage(source,source.selected):pathTo(source);
  return {nodes,selected:source.selected,path:new Set(path.map(p=>p.id))};
}
type Graph = ReturnType<typeof renderGraph>;

function Batch({ kind, items }: { kind: keyof Model; items: Part[] }) {
  const mesh = useRef<InstancedMesh>(null);
  useLayoutEffect(() => {
    const object = new Object3D();
    const batch = mesh.current!;
    items.forEach(({ pos, rot, color, scale }, i) => {
      object.position.fromArray(pos);
      object.rotation.set(rot[0],rot[1],rot[2]);
      object.scale.fromArray(scale);
      object.updateMatrix();
      batch.setMatrixAt(i,object.matrix);
      batch.setColorAt(i,new Color(color));
    });
    batch.instanceMatrix.needsUpdate = true;
    if (batch.instanceColor) batch.instanceColor.needsUpdate = true;
    batch.computeBoundingSphere();
  }, [items]);
  return <instancedMesh ref={mesh} args={[undefined,undefined,items.length]} castShadow receiveShadow>
    {kind === "block" && <primitive object={block} attach="geometry" />}
    {kind === "leaf" && <icosahedronGeometry args={[1,1]} />}
    {kind === "pole" && <cylinderGeometry args={[1,1,1,12]} />}
    {kind === "cone" && <coneGeometry args={[1,1,8]} />}
    <meshStandardMaterial roughness={.88} flatShading />
  </instancedMesh>;
}

// All blocks share the same softly chamfered unit geometry.
const block = new RoundedBoxGeometry(1,1,1,1,.028);

function Miniature({ model }: {model: Model}) {
  return <>{(Object.keys(model) as (keyof Model)[]).map(kind=>model[kind].length>0 &&
    <Batch key={kind} kind={kind} items={model[kind]} />)}</>;
}

function Landmark({ game, id }: { game: Graph; id: number }) {
  const world = game.nodes[id].world;
  const node = game.nodes[id];
  const progress = node.progress;
  const model = useMemo(() => world === "earth" ? null :
    buildModel(world,node.month,node.hours,progress,node.balance>=0), [world,node,progress]);
  return <group scale={.58} rotation={[.54,-.56,0]}>
    {model ? <group position={[0,-1.28,0]}><Miniature model={model}/></group> :
      <mesh><icosahedronGeometry args={[4.4,2]} /><meshStandardMaterial color="#378ab0" flatShading /></mesh>}
  </group>;
}

type SceneProps = {
  game: Graph; overview: boolean; reduced: boolean; yaw: number; zoom: number;
  visit: (id: number) => void; fail: () => void;
};

function layout(game: Graph) {
  const points: Vector3[] = [];
  let leaves = 0, depth = 0;
  function place(id: number, level: number): number {
    depth = Math.max(depth,level);
    const children = game.nodes.filter(n => n.parent === id).map(n => place(n.id, level+1));
    const lane = children.length ? (children[0]+children[children.length-1])/2 : leaves++;
    points[id] = new Vector3(lane,-level,Math.sin(id*1.76)*3);
    return lane;
  }
  place(0,0);
  points.forEach(p => p.set((p.x-(leaves-1)/2)*19,(p.y+depth/2)*9,p.z));
  return { points, width: Math.max(38,leaves*19), height: Math.max(36,depth*9+14) };
}

function Network({ game, points, visit }: Pick<SceneProps,"game"|"visit"> & { points: Vector3[] }) {
  const path = game.path;
  const size = useThree(state => state.size);
  const compact = game.nodes.length > 14 || size.height < 290;
  return <>{game.nodes.map(n => {
    const point = points[n.id];
    const parent = n.parent !== null ? points[n.parent] : null;
    const selected = n.id === game.selected;
    const color = path.has(n.id) ? "#256853" : "#819b92";
    return <group key={n.id}>
      {parent && <CubicBezierLine start={[parent.x,parent.y,-11]} end={[point.x,point.y,-11]}
        midA={[parent.x,parent.y-5,-11]} midB={[point.x,point.y+5,-11]}
        color={color} lineWidth={path.has(n.id)?3:2} />}
      <group position={point} onClick={e => { e.stopPropagation(); visit(n.id); }}>
        {!selected && !compact && <Landmark game={game} id={n.id} />}
        {!selected && compact && <mesh>
          <icosahedronGeometry args={[2.3,2]} /><meshStandardMaterial color={color} flatShading />
        </mesh>}
        {selected && <mesh>
          <torusGeometry args={[5.7,.21,8,46]} /><meshBasicMaterial color="#22654e" />
        </mesh>}
      </group>
    </group>;
  })}</>;
}

function Stage({ game, overview, reduced, yaw, zoom, visit, fail, pins }: SceneProps & { pins: RefObject<HTMLDivElement | null> }) {
  const { camera, size, gl, invalidate } = useThree();
  const world = game.nodes[game.selected].world;
  const node = game.nodes[game.selected];
  const progress = node.progress;
  const model = useMemo(() => world === "earth" ? null : buildModel(world,node.month,node.hours,progress,node.balance>=0),
    [world,node.month,node.hours,progress,node.balance]);
  const map = useMemo(() => layout(game),[game.nodes]);
  const angle = useRef<Group>(null);
  const point = map.points[node.id];
  const small = Math.min(size.width,size.height*(world==="campus" ? 1.24 : 1.12));
  const focus = useRef({ x:point.x,y:point.y, zoom:small/13 });
  const target = useMemo(()=>new Object3D(),[]);
  const lastOverview = useRef(overview);
  useEffect(() => {
    const canvas = gl.domElement;
    canvas.addEventListener("webglcontextlost",fail);
    return () => canvas.removeEventListener("webglcontextlost",fail);
  },[gl,fail]);
  useLayoutEffect(() => {
    if (!overview && !lastOverview.current) {
      focus.current.x = point.x;
      focus.current.y = point.y;
    }
    lastOverview.current = overview;
    invalidate();
  },[point,overview,invalidate]);
  useFrame((_,delta) => {
    const cam = camera as OrthographicCamera;
    const view = focus.current;
    const ratio = reduced ? 1 : 1-Math.exp(-Math.min(.04,delta)*15);
    const target = overview ? Math.min(size.width/map.width,size.height/map.height) : small/13*zoom;
    const x = overview ? 0 : point.x, y = overview ? 0 : point.y;
    // Interpolate camera center in screen space, keeping the destination in view.
    const nextZoom = view.zoom + (target-view.zoom)*ratio;
    view.x = (view.x*view.zoom*(1-ratio)+x*target*ratio)/nextZoom;
    view.y = (view.y*view.zoom*(1-ratio)+y*target*ratio)/nextZoom;
    view.zoom = nextZoom;
    cam.zoom = view.zoom;
    cam.position.set(view.x,view.y,70);
    cam.updateProjectionMatrix();
    // Project accessible DOM controls onto the orthographic scene without
    // creating a second React root for every floating label.
    if (overview && pins.current) {
      const compact = game.nodes.length > 14 || size.height < 290;
      pins.current.classList.toggle("dense", compact);
      map.points.forEach((p,i) => {
        const pin = pins.current?.children[i] as HTMLButtonElement | undefined;
        if (!pin) return;
        const offset = compact ? 0 : (p.x<0?-1:1)*(i===node.id?7.5:5.3);
        const left = Math.min(size.width-16,Math.max(16,size.width/2 + (p.x+offset-view.x)*view.zoom));
        const top = size.height/2 - (p.y-view.y)*view.zoom;
        pin.classList.toggle("edge-label",left < 137 || left > size.width-137);
        pin.style.transform = `translate(${left}px,${top}px) translate(-50%,-50%)`;
      });
    }
    const rotation = angle.current!.rotation;
    rotation.y += (yaw-rotation.y)*ratio;
    if (Math.abs(target-view.zoom)+Math.abs(x-view.x)+Math.abs(y-view.y)+Math.abs(yaw-rotation.y)>.001) invalidate();
  });
  return <>
    <hemisphereLight args={["#fff9ed","#e8dcfa",1.76]} />
    <primitive object={target} position={point} />
    <directionalLight position={[point.x-6,point.y+10,point.z+6]} target={target} intensity={2.15}
      castShadow={!overview && world!=="earth"} shadow-mapSize={[1024,1024]} shadow-bias={-.0003} shadow-normalBias={.025}
      shadow-camera-left={-8} shadow-camera-right={8} shadow-camera-top={8} shadow-camera-bottom={-8}
      shadow-camera-far={35} />
    <group position={point}>
      <group rotation={[world==="earth"?.25:.53,0,0]}>
        <group ref={angle} rotation={[0,yaw,0]}>
          {model ? <group position={[0,world==="studio"?-1:-1.33,0]}>
            <Miniature model={model} />
          </group> : <Globe month={node.month} hours={node.hours} motion={!reduced && !overview} />}
        </group>
      </group>
    </group>
    {overview && <Network game={game} visit={visit} points={map.points} />}
  </>;
}

export default function Scene(input: Omit<SceneProps,"game"> & {game:Game|Life}) {
  const graph=useMemo(()=>renderGraph(input.game),[input.game]);
  const props={...input,game:graph};
  const rotate = graph.nodes[graph.selected].world==="earth" && !props.reduced && !props.overview;
  const pins = useRef<HTMLDivElement>(null);
  const positions = useMemo(()=>layout(props.game).points,[props.game.nodes]);
  const spread = positions.some(p=>Math.abs(p.x)>10);
  return <><Canvas orthographic camera={{position:[0,0,70],near:.1,far:180}}
    dpr={[1,1.6]} gl={{antialias:true,alpha:true,toneMapping:NoToneMapping}}
    frameloop={rotate?"always":"demand"} shadows={{type:PCFShadowMap}}
    fallback={<p>WebGL is unavailable. Choose List to navigate.</p>}>
    <Stage {...props} pins={pins} />
  </Canvas>
  {props.overview && <div className={spread ? "pins spread" : "pins"} ref={pins}>
    {props.game.nodes.map(n => <button key={n.id} className={`step-pin ${n.id===props.game.selected?"current":""}`}
      aria-label={`Visit step ${n.id+1} · ${n.label}`} title={n.label+" · "+n.title}
      onClick={()=>props.visit(n.id)}>{n.id+1}
      <span className={positions[n.id].x<0?"west":"east"}>{n.parent !== null && props.game.nodes[n.parent].choices.length>1 ? n.label : n.title}</span>
    </button>)}
  </div>}
  </>;
}
