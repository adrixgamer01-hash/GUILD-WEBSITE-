import { Canvas } from '@react-three/fiber'
import { Float, Stars } from '@react-three/drei'

export default function Scene() {
  return <div className="scene"><Canvas camera={{ position: [0, 0, 5] }}><ambientLight intensity={1.5}/><pointLight position={[3,3,4]} intensity={35} color="#8c63ff"/><pointLight position={[-3,-2,2]} intensity={18} color="#28d8e7"/><Stars radius={70} depth={35} count={1400} factor={3} fade speed={0.5}/><Float speed={1.5} rotationIntensity={1.2} floatIntensity={1.4}><mesh><icosahedronGeometry args={[1.25,1]}/><meshStandardMaterial color="#7c4dff" metalness={0.8} roughness={0.18} wireframe/></mesh></Float></Canvas></div>
}
