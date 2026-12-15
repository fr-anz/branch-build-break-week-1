import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { CanvasTexture, SRGBColorSpace, type Group } from "three";
import { feature } from "topojson-client";
import type { Topology, GeometryCollection } from "topojson-specification";
import land from "world-atlas/land-110m.json";

function atlas() {
  const canvas = document.createElement("canvas");
  canvas.width = 2048;
  canvas.height = 1024;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#207398";
  ctx.fillRect(0, 0, 2048, 1024);
  ctx.strokeStyle = "#66b4c5";
  for(let i = 0; i < 24; i++) {
    ctx.beginPath();
    ctx.moveTo(i*2048/24,0); ctx.lineTo(i*2048/24,1024);
    ctx.moveTo(0,i*2048/24); ctx.lineTo(2048,i*2048/24);
    ctx.stroke();
  }
  const data = land as unknown as Topology<{ land: GeometryCollection }>;
  for (const area of feature(data, data.objects.land).features) {
    const shape = area.geometry;
    if (shape.type !== "MultiPolygon" && shape.type !== "Polygon") continue;
    for (const polygon of shape.type === "Polygon" ? [shape.coordinates] : shape.coordinates) {
      ctx.beginPath();
      for (const ring of polygon) {
        for (const [lon, lat] of ring) ctx.lineTo((lon + 180)*2048/360,(90-lat)*1024/180);
        ctx.closePath();
      }
      ctx.strokeStyle = "#ade7bf";
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.fillStyle = "#7cc87b";
      ctx.fill("evenodd");
    }
  }
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  return texture;
}

export default function Globe({ month, hours, motion }: { month: number; hours: number; motion: boolean }) {
  const texture = useMemo(atlas, []);
  useEffect(() => () => texture.dispose(), [texture]);
  const group = useRef<Group>(null);
  useFrame((_, delta) => {
    if (motion && group.current) group.current.rotation.y += Math.min(.06,delta)*.09;
  });
  return <group ref={group}>
    <group rotation={[0,-3.62,0]}>
      <mesh>
        <sphereGeometry args={[4.22,80,48]} />
        <meshStandardMaterial map={texture} roughness={.86} />
      </mesh>
      {Array.from({length: 1+Math.min(10,month+Math.floor(hours/8))},(_,i) => {
        const lon = (120 + i*47) * Math.PI/180;
        const lat = (.24 + Math.sin(i*1.7)*.63);
        return <mesh key={i} position={[4.3*Math.cos(lat)*Math.cos(lon),4.3*Math.sin(lat),-4.3*Math.cos(lat)*Math.sin(lon)]}>
          <sphereGeometry args={[.116,12,10]}/><meshBasicMaterial color="#ffd662" />
        </mesh>;
      })}
    </group>
    {[-.42,.48].map(angle => <mesh key={angle} rotation={[Math.PI/2,angle,0]}>
      <torusGeometry args={[4.78,.016,6,120]}/><meshBasicMaterial color="#f6feee" />
    </mesh>)}
  </group>;
}
