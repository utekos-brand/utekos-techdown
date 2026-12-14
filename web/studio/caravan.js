import * as T from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {beam, box, finish, material, mesh} from './set-materials.js';

// A touring caravan with a hitch, inset glazing and a picnic pitch on the inland side of the deck.
export function addCaravanPitch(group,orbit,evening=false) {
  const pitch = new T.Group();
  pitch.position.set(orbit?5.8:3.6, -.04, orbit?6.6:3.8);
  pitch.rotation.y = -.52;
  group.add(pitch);
  const ivory = material('#d9d7c8', {metalness:.18, roughness:.39});
  const trim = material('#343d3f', {metalness:.35});
  const glass = evening?material('#574534',{emissive:'#ffac52',emissiveIntensity:.53,roughness:.2}):material('#344f58', {metalness:.47, roughness:.19});
  const rubber = material('#242628');
  const metal = material('#949492', {metalness:.73, roughness:.36});
  const coach = new T.Group();
  pitch.add(coach);
  const rounded = (w,h,d,r,mat,x,y,z) =>
    mesh(coach,new RoundedBoxGeometry(w,h,d,3,r),mat,x,y,z);
  rounded(2.04,1.98,4.52,.27,ivory,0,1.39,0);
  rounded(1.86,.29,4.34,.12,trim,0,.50,0);
  rounded(.74,.11,.61,.045,ivory,.2,2.40,-.36);
  for (const side of [-1,1]) {
    for (const z of [-1.21,.21]) {
      rounded(.04,.69,1.04,.019,trim,side*1.015,1.62,z);
      rounded(.04,.59,.94,.018,glass,side*1.036,1.62,z);
      if(evening){
        box(coach,side*1.058,1.62,z,.018,.62,.034,trim);
        for(const s of [-1,1])for(let j=0;j<4;j++)
          box(coach,side*(1.061+.007*(j%2)),1.62,z+s*(.45-.028*j),.012,.58,.032,finish('cloth'));
      }
    }
    rounded(.035,1.65,.62,.015,trim,side*1.011,1.30,1.33);
    rounded(.035,1.57,.55,.015,ivory,side*1.029,1.30,1.33);
    rounded(.035,.48,.36,.014,glass,side*1.048,1.67,1.33);
    box(coach,side*1.053,1.13,1.51,.024,.045,.083,trim);
    box(coach,side*1.021,1.06,-.46,.016,.038,2.88,metal);
    box(coach,side*1.018,1.00,-.65,.016,.026,2.5,trim);
    const wheel=mesh(coach,new T.CylinderGeometry(.33,.33,.16,28),rubber,side*.99,.33,-.28);
    wheel.rotation.z=Math.PI/2;
    const hub=mesh(coach,new T.CylinderGeometry(.19,.19,.018,24),metal,side*1.08,.33,-.28);
    hub.rotation.z=Math.PI/2;
    beam(coach,[side*.75,.48,-1.95],[0,.4,-3.05],.047,metal);
    box(coach,side*.77,.67,2.20,.22,.12,.09,material('#833e31'));
  }
  rounded(1.37,.71,.065,.03,trim,0,1.63,-2.24);
  rounded(1.28,.62,.07,.03,glass,0,1.63,-2.26);
  // Roll-out awning on the door side, with fabric pitched away for drainage.
  const awning=box(coach,-1.86,1.97,0,1.72,.034,3.35,finish('cloth'));
  awning.rotation.z=.11;
  for(const z of [-1.58,1.58]){
    beam(coach,[-2.70,.02,z],[-2.70,1.88,z],.023,metal);
    beam(coach,[-2.7,1.88,z],[-1.02,2.07,z],.018,metal);
  }
  const wood=finish('cedar');
  const table=new T.Group();table.position.set(-1.95,0,.14);table.rotation.y=.12;pitch.add(table);
  for(let i=0;i<5;i++)box(table,(i-2)*.146,.74,0,.139,.046,1.53,wood);
  for(const sign of [-1,1]){
    box(table,sign*.59,.43,0,.27,.048,1.53,wood);
    for(const z of [-.53,.53])beam(table,[sign*.55,0,z],[-sign*.14,.72,z],.04,wood,4);
  }
}
