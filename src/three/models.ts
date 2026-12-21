import * as THREE from 'three';
import { CargoSelection, TrafficKind, VehicleSpec } from '../types/game';
import {
  createBusSideTexture,
  createCabDoorArtTexture,
  createSignboardTexture,
  createTruckArtPanelTexture,
  createTruckBackTexture,
  createTruckCrownTexture,
  createTruckGrilleButterflyTexture,
} from './proceduralTextures';

export interface TruckRig {
  group: THREE.Group;
  wheels: THREE.Group[];
  frontWheelPivots: THREE.Group[];
  brakeLightsMat: THREE.MeshStandardMaterial;
  headlightMat: THREE.MeshStandardMaterial;
  headlightSpotL: THREE.SpotLight;
  headlightSpotR: THREE.SpotLight;
  tassels: THREE.Mesh[];
  cargoMeshes: THREE.Group[];
  cargoMoundMats: THREE.MeshStandardMaterial[];
  exhaustTipLocal: THREE.Vector3;
  cockpitEyeLocal: THREE.Vector3;
}

export interface ThiefRig {
  group: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  basket: THREE.Mesh;
}

function makeWheel(radius: number, width: number): THREE.Group {
  const wheelGroup = new THREE.Group();
  const tireGeo = new THREE.CylinderGeometry(radius, radius, width, 18);
  tireGeo.rotateZ(Math.PI / 2);
  const tireMat = new THREE.MeshStandardMaterial({
    color: 0x16191f,
    roughness: 0.88,
    metalness: 0.08,
  });
  const tire = new THREE.Mesh(tireGeo, tireMat);
  tire.castShadow = true;
  wheelGroup.add(tire);

  const rimGeo = new THREE.CylinderGeometry(radius * 0.56, radius * 0.56, width + 0.03, 12);
  rimGeo.rotateZ(Math.PI / 2);
  const rimMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    roughness: 0.3,
    metalness: 0.78,
  });
  wheelGroup.add(new THREE.Mesh(rimGeo, rimMat));

  const hubGeo = new THREE.CylinderGeometry(radius * 0.22, radius * 0.22, width + 0.06, 8);
  hubGeo.rotateZ(Math.PI / 2);
  const hubMat = new THREE.MeshStandardMaterial({
    color: 0xb91c1c,
    roughness: 0.4,
    metalness: 0.5,
  });
  wheelGroup.add(new THREE.Mesh(hubGeo, hubMat));

  return wheelGroup;
}

export function createBangladeshiTruck(
  vehicle: VehicleSpec,
  cargoItems: CargoSelection[],
  maxAnisotropy = 4
): TruckRig {
  const group = new THREE.Group();
  const isPickup = vehicle.id === 'pickup';
  const isCovered = vehicle.id === 'covered';

  const bodyW = isPickup ? 1.78 : isCovered ? 2.24 : 2.16;
  const bedLen = isPickup ? 2.65 : isCovered ? 4.65 : 4.35;
  const cabLen = isPickup ? 1.5 : 1.8;
  const wheelRadius = isPickup ? 0.38 : 0.48;
  const wheelWidth = isPickup ? 0.24 : 0.32;

  const sideTex = createTruckArtPanelTexture(
    vehicle.primaryColor,
    vehicle.accentColor,
    vehicle.nickname,
    maxAnisotropy
  );
  const backTex = createTruckBackTexture(
    vehicle.primaryColor,
    vehicle.backSlogan,
    maxAnisotropy
  );

  const chassisMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.75,
    metalness: 0.45,
  });
  const cabMat = new THREE.MeshStandardMaterial({
    color: vehicle.primaryColor,
    roughness: 0.36,
    metalness: 0.22,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: vehicle.accentColor,
    roughness: 0.34,
    metalness: 0.28,
  });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    roughness: 0.1,
    metalness: 0.65,
  });

  // 1. Grounded Chassis Beam
  const totalLen = bedLen + cabLen + 0.35;
  const chassis = new THREE.Mesh(
    new THREE.BoxGeometry(bodyW * 0.78, 0.24, totalLen),
    chassisMat
  );
  chassis.position.set(0, wheelRadius + 0.1, 0);
  chassis.castShadow = true;
  group.add(chassis);

  const hoodYellowMat = new THREE.MeshStandardMaterial({
    color: vehicle.id === 'open' ? 0xfacc15 : vehicle.primaryColor,
    roughness: 0.3,
    metalness: 0.2,
  });
  const doorTex = createCabDoorArtTexture(maxAnisotropy);
  const doorMat = new THREE.MeshStandardMaterial({ map: doorTex, roughness: 0.4 });
  const cabSideMat = vehicle.id === 'open' ? doorMat : cabMat;

  // 2. Cab & Long Nose Hood (facing -Z, matching iconic Bangladeshi Bedford/Tata 1613)
  const cabZ = -totalLen * 0.5 + cabLen * 0.5 + 0.34;
  const cabH = isPickup ? 1.28 : 1.65;
  const cab = new THREE.Mesh(
    new THREE.BoxGeometry(bodyW * 0.92, cabH, cabLen * 0.64),
    [cabSideMat, cabSideMat, hoodYellowMat, chassisMat, cabMat, hoodYellowMat]
  );
  cab.position.set(0, wheelRadius + 0.22 + cabH * 0.5, cabZ + 0.22);
  cab.castShadow = true;
  group.add(cab);

  // Iconic Rounded Yellow Nose Hood
  const hoodH = cabH * 0.56;
  const hoodLen = isPickup ? cabLen * 0.44 : cabLen * 0.56;
  const hood = new THREE.Mesh(
    new THREE.BoxGeometry(bodyW * 0.72, hoodH, hoodLen),
    hoodYellowMat
  );
  hood.position.set(0, wheelRadius + 0.22 + hoodH * 0.5, cabZ - cabLen * 0.44);
  hood.castShadow = true;
  group.add(hood);

  // Black Front Wheel Arch Mudguards + Yellow Side Fenders
  [-1, 1].forEach((side) => {
    const fender = new THREE.Mesh(
      new THREE.BoxGeometry(0.18, hoodH * 0.65, hoodLen * 0.88),
      hoodYellowMat
    );
    fender.position.set(side * (bodyW * 0.42), wheelRadius + 0.18 + hoodH * 0.35, cabZ - cabLen * 0.42);
    const arch = new THREE.Mesh(
      new THREE.BoxGeometry(0.22, 0.14, 0.92),
      chassisMat
    );
    arch.position.set(side * (bodyW * 0.45), wheelRadius + 0.36, cabZ - 0.16);
    const markerStalk = new THREE.Mesh(
      new THREE.CylinderGeometry(0.018, 0.018, 0.34, 6),
      chassisMat
    );
    markerStalk.position.set(side * (bodyW * 0.47), wheelRadius + 0.58, cabZ - cabLen * 0.76);
    group.add(fender, arch, markerStalk);
  });

  // Painted Butterfly Radiator Grille, Teal Tubular Bull-Bar Bumper & BD License Plate
  const grilleTex = createTruckGrilleButterflyTexture(maxAnisotropy);
  const grille = new THREE.Mesh(
    new THREE.BoxGeometry(bodyW * 0.54, hoodH * 0.62, 0.08),
    new THREE.MeshStandardMaterial({ map: grilleTex, roughness: 0.35, metalness: 0.3 })
  );
  grille.position.set(0, wheelRadius + 0.22 + hoodH * 0.5, cabZ - cabLen * 0.72);
  group.add(grille);

  const bullBarMat = new THREE.MeshStandardMaterial({
    color: vehicle.id === 'open' ? 0x0f766e : 0xb91c1c,
    roughness: 0.4,
    metalness: 0.5,
  });
  const frontBumper = new THREE.Mesh(
    new THREE.BoxGeometry(bodyW * 1.0, 0.18, 0.16),
    bullBarMat
  );
  frontBumper.position.set(0, wheelRadius + 0.08, cabZ - cabLen * 0.78);
  const upperBar = new THREE.Mesh(
    new THREE.BoxGeometry(bodyW * 0.96, 0.07, 0.08),
    bullBarMat
  );
  upperBar.position.set(0, wheelRadius + 0.34, cabZ - cabLen * 0.8);
  const midBar = new THREE.Mesh(
    new THREE.BoxGeometry(bodyW * 0.96, 0.06, 0.08),
    bullBarMat
  );
  midBar.position.set(0, wheelRadius + 0.22, cabZ - cabLen * 0.8);
  group.add(frontBumper, upperBar, midBar);

  [-0.78, -0.35, 0.35, 0.78].forEach((bx) => {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.32, 0.08), bullBarMat);
    post.position.set(bx * (bodyW / 2.16), wheelRadius + 0.22, cabZ - cabLen * 0.79);
    group.add(post);
  });

  const frontPlate = new THREE.Mesh(
    new THREE.BoxGeometry(0.46, 0.16, 0.05),
    new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.4 })
  );
  frontPlate.position.set(-bodyW * 0.18, wheelRadius - 0.04, cabZ - cabLen * 0.82);
  group.add(frontPlate);

  // Windshield, Sun-Visor & Side Mirrors
  const windshield = new THREE.Mesh(
    new THREE.BoxGeometry(bodyW * 0.82, cabH * 0.4, 0.06),
    glassMat
  );
  windshield.position.set(0, wheelRadius + 0.22 + cabH * 0.72, cabZ - cabLen * 0.12);
  windshield.rotation.x = 0.14;
  group.add(windshield);

  const visor = new THREE.Mesh(
    new THREE.BoxGeometry(bodyW * 0.96, 0.12, 0.38),
    new THREE.MeshStandardMaterial({ color: 0xea580c, roughness: 0.38 })
  );
  visor.position.set(0, wheelRadius + 0.22 + cabH * 0.96, cabZ - cabLen * 0.24);
  visor.rotation.x = 0.18;
  group.add(visor);

  [-1, 1].forEach((side) => {
    const mirror = new THREE.Mesh(
      new THREE.BoxGeometry(0.14, 0.34, 0.08),
      chassisMat
    );
    mirror.position.set(side * (bodyW * 0.53), wheelRadius + cabH * 0.78, cabZ - 0.08);
    group.add(mirror);
  });

  // Iconic Bangladeshi White Ornate Roof Crown (মুকুট) & Rolled Tarpaulin (ত্রিপল)
  const crownTex = createTruckCrownTexture(vehicle.nickname, maxAnisotropy);
  const crownBaseY = wheelRadius + 0.22 + cabH;
  const crown = new THREE.Mesh(
    new THREE.BoxGeometry(bodyW * 0.94, 0.62, 0.18),
    new THREE.MeshStandardMaterial({ map: crownTex, roughness: 0.38 })
  );
  crown.position.set(0, crownBaseY + 0.31, cabZ - 0.04);
  crown.castShadow = true;
  group.add(crown);

  // Rolled black tarpaulin bundle on cab roof behind crown (as seen in reference photo)
  const tarpRoll = new THREE.Mesh(
    new THREE.CylinderGeometry(0.18, 0.2, bodyW * 0.78, 10),
    new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.85 })
  );
  tarpRoll.rotation.z = Math.PI / 2;
  tarpRoll.position.set(0, crownBaseY + 0.18, cabZ + 0.34);
  group.add(tarpRoll);

  // Tall Vertical Exhaust Stack Pipe (behind cab on right side)
  const pipeX = bodyW * 0.48;
  const pipeZ = cabZ + 0.58;
  const pipeH = isPickup ? 1.3 : 2.15;
  const pipe = new THREE.Mesh(
    new THREE.CylinderGeometry(0.06, 0.075, pipeH, 8),
    new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.4, metalness: 0.75 })
  );
  pipe.position.set(pipeX, wheelRadius + 0.4 + pipeH * 0.5, pipeZ);
  group.add(pipe);
  const exhaustTipLocal = new THREE.Vector3(pipeX, wheelRadius + 0.4 + pipeH + 0.08, pipeZ);

  // Headlights + SpotLights
  const headlightMat = new THREE.MeshStandardMaterial({
    color: 0xfef08a,
    emissive: 0xfef08a,
    emissiveIntensity: 0.55,
    roughness: 0.2,
  });
  const hlGeo = new THREE.BoxGeometry(0.26, 0.16, 0.08);
  const hlL = new THREE.Mesh(hlGeo, headlightMat);
  hlL.position.set(-bodyW * 0.33, wheelRadius + 0.44, cabZ - cabLen * 0.69);
  const hlR = new THREE.Mesh(hlGeo, headlightMat);
  hlR.position.set(bodyW * 0.33, wheelRadius + 0.44, cabZ - cabLen * 0.69);
  group.add(hlL, hlR);

  const headlightSpotL = new THREE.SpotLight(0xfff3b0, 0, 52, Math.PI / 5.2, 0.45, 1.2);
  headlightSpotL.position.copy(hlL.position);
  headlightSpotL.target.position.set(-1.1, 0.2, cabZ - 22);
  group.add(headlightSpotL, headlightSpotL.target);

  const headlightSpotR = new THREE.SpotLight(0xfff3b0, 0, 52, Math.PI / 5.2, 0.45, 1.2);
  headlightSpotR.position.copy(hlR.position);
  headlightSpotR.target.position.set(1.1, 0.2, cabZ - 22);
  group.add(headlightSpotR, headlightSpotR.target);

  // 3. Cargo Bed (+Z half)
  const bedZ = totalLen * 0.5 - bedLen * 0.5 - 0.12;
  const bedFloorY = wheelRadius + 0.24;
  const sidePanelMat = new THREE.MeshStandardMaterial({
    map: sideTex,
    roughness: 0.45,
    metalness: 0.12,
  });
  const backPanelMat = new THREE.MeshStandardMaterial({
    map: backTex,
    roughness: 0.45,
    metalness: 0.12,
  });

  const cargoMeshes: THREE.Group[] = [];
  const cargoMoundMats: THREE.MeshStandardMaterial[] = [];

  if (isCovered) {
    const boxH = 1.95;
    const cargoBox = new THREE.Mesh(
      new THREE.BoxGeometry(bodyW, boxH, bedLen),
      [sidePanelMat, sidePanelMat, cabMat, chassisMat, backPanelMat, cabMat]
    );
    cargoBox.position.set(0, bedFloorY + boxH * 0.5, bedZ);
    cargoBox.castShadow = true;
    cargoBox.receiveShadow = true;
    group.add(cargoBox);
  } else {
    const wallH = isPickup ? 0.72 : 1.24;
    const wallT = 0.09;
    const bedInnerMat = new THREE.MeshStandardMaterial({ color: 0x7f1d1d, roughness: 0.85 });
    const floor = new THREE.Mesh(new THREE.BoxGeometry(bodyW, 0.1, bedLen), bedInnerMat);
    floor.position.set(0, bedFloorY + 0.05, bedZ);
    group.add(floor);

    const leftWall = new THREE.Mesh(
      new THREE.BoxGeometry(wallT, wallH, bedLen),
      [bedInnerMat, sidePanelMat, sidePanelMat, chassisMat, sidePanelMat, sidePanelMat]
    );
    leftWall.position.set(-bodyW * 0.5 + wallT * 0.5, bedFloorY + wallH * 0.5, bedZ);
    leftWall.castShadow = true;

    const rightWall = new THREE.Mesh(
      new THREE.BoxGeometry(wallT, wallH, bedLen),
      [sidePanelMat, bedInnerMat, sidePanelMat, chassisMat, sidePanelMat, sidePanelMat]
    );
    rightWall.position.set(bodyW * 0.5 - wallT * 0.5, bedFloorY + wallH * 0.5, bedZ);
    rightWall.castShadow = true;

    const backWall = new THREE.Mesh(
      new THREE.BoxGeometry(bodyW, wallH, wallT),
      [sidePanelMat, sidePanelMat, sidePanelMat, chassisMat, backPanelMat, bedInnerMat]
    );
    backWall.position.set(0, bedFloorY + wallH * 0.5, bedZ + bedLen * 0.5 - wallT * 0.5);
    backWall.castShadow = true;

    const frontWall = new THREE.Mesh(new THREE.BoxGeometry(bodyW, wallH, wallT), bedInnerMat);
    frontWall.position.set(0, bedFloorY + wallH * 0.5, bedZ - bedLen * 0.5 + wallT * 0.5);

    group.add(leftWall, rightWall, backWall, frontWall);

    // Underslung Spare Tire under chassis (visible from side angle just like the photo!)
    if (!isPickup) {
      const spare = makeWheel(wheelRadius * 0.88, wheelWidth * 0.9);
      spare.rotation.z = Math.PI / 2;
      spare.position.set(-bodyW * 0.25, wheelRadius - 0.04, bedZ - bedLen * 0.22);
      group.add(spare);
    }

    // Stacked Bamboo Vegetable Baskets (বেতের ঝুড়ি) heaped proudly above the wooden bed!
    const basketMat = new THREE.MeshStandardMaterial({ color: 0xa16207, roughness: 0.85 });
    const rows = isPickup ? 2 : 3;
    const cols = 2;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const basketGroup = new THREE.Group();
        const bz = bedZ - bedLen * 0.3 + r * (bedLen * 0.32);
        const bx = (c === 0 ? -1 : 1) * (bodyW * 0.23);
        const item = cargoItems[(r * cols + c) % Math.max(1, cargoItems.length)]?.item;
        const vegColor = item?.color ?? '#16a34a';

        const basketMesh = new THREE.Mesh(
          new THREE.CylinderGeometry(0.42, 0.32, 0.68, 10),
          basketMat
        );
        basketMesh.position.y = 0.34;
        basketMesh.castShadow = true;
        basketGroup.add(basketMesh);

        const moundMat = new THREE.MeshStandardMaterial({ color: vegColor, roughness: 0.68 });
        const moundMesh = new THREE.Mesh(new THREE.IcosahedronGeometry(0.42, 1), moundMat);
        moundMesh.scale.set(1, 0.78, 1);
        moundMesh.position.y = 0.74;
        moundMesh.castShadow = true;
        basketGroup.add(moundMesh);

        basketGroup.position.set(bx, bedFloorY + 0.32, bz);
        group.add(basketGroup);
        cargoMeshes.push(basketGroup);
        cargoMoundMats.push(moundMat);
      }
    }
  }

  // 4. Rear Bumper, Brake Lights & Hanging Tassels (ঝালর)
  const rearZ = bedZ + bedLen * 0.5 + 0.06;
  const bumper = new THREE.Mesh(new THREE.BoxGeometry(bodyW * 0.98, 0.16, 0.12), chassisMat);
  bumper.position.set(0, wheelRadius + 0.06, rearZ);
  group.add(bumper);

  const brakeLightsMat = new THREE.MeshStandardMaterial({
    color: 0xef4444,
    emissive: 0xef4444,
    emissiveIntensity: 0.55,
    roughness: 0.2,
  });
  const blL = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.14, 0.06), brakeLightsMat);
  blL.position.set(-bodyW * 0.38, wheelRadius + 0.18, rearZ + 0.04);
  const blR = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.14, 0.06), brakeLightsMat);
  blR.position.set(bodyW * 0.38, wheelRadius + 0.18, rearZ + 0.04);
  group.add(blL, blR);

  const tassels: THREE.Mesh[] = [];
  for (let i = -3; i <= 3; i++) {
    const tassel = new THREE.Mesh(
      new THREE.BoxGeometry(0.06, 0.26, 0.04),
      new THREE.MeshStandardMaterial({
        color: i % 2 === 0 ? 0xfacc15 : 0xec4899,
        roughness: 0.68,
      })
    );
    tassel.position.set(i * 0.23, wheelRadius - 0.12, rearZ + 0.02);
    group.add(tassel);
    tassels.push(tassel);
  }

  // 5. Wheels (6-wheeler tandem rear axles for Open Truck & Covered Van; 4 wheels for Pickup)
  const wheels: THREE.Group[] = [];
  const frontWheelPivots: THREE.Group[] = [];

  const frontZ = cabZ - 0.1;
  const wheelOffsetX = bodyW * 0.48;
  const rearAxleOffsets = isPickup ? [bedZ + bedLen * 0.24] : [bedZ + bedLen * 0.12, bedZ + bedLen * 0.36];

  [-1, 1].forEach((side) => {
    const pivot = new THREE.Group();
    pivot.position.set(side * wheelOffsetX, wheelRadius, frontZ);
    const wMesh = makeWheel(wheelRadius, wheelWidth);
    pivot.add(wMesh);
    group.add(pivot);
    frontWheelPivots.push(pivot);
    wheels.push(wMesh);

    rearAxleOffsets.forEach((rz) => {
      const rearW = makeWheel(wheelRadius, wheelWidth);
      rearW.position.set(side * wheelOffsetX, wheelRadius, rz);
      group.add(rearW);
      wheels.push(rearW);
    });
  });

  const cockpitEyeLocal = new THREE.Vector3(
    -bodyW * 0.2,
    wheelRadius + 0.22 + cabH * 0.72,
    cabZ - cabLen * 0.32
  );

  return {
    group,
    wheels,
    frontWheelPivots,
    brakeLightsMat,
    headlightMat,
    headlightSpotL,
    headlightSpotR,
    tassels,
    cargoMeshes,
    cargoMoundMats,
    exhaustTipLocal,
    cockpitEyeLocal,
  };
}

export function createTrafficVehicleMesh(
  kind: TrafficKind,
  isOncoming: boolean,
  maxAnisotropy = 4
): THREE.Group {
  const outer = new THREE.Group();
  const g = new THREE.Group();
  // All vehicles are constructed facing +Z (oncoming); same-lane rotates inner group by PI
  if (!isOncoming) {
    g.rotation.y = Math.PI;
  }
  outer.add(g);

  const darkMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.85 });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.15, metalness: 0.65 });
  const hlMat = new THREE.MeshStandardMaterial({
    color: 0xfef08a,
    emissive: 0xfef08a,
    emissiveIntensity: 0.9,
  });
  const tlMat = new THREE.MeshStandardMaterial({
    color: 0xef4444,
    emissive: 0xef4444,
    emissiveIntensity: 0.7,
  });
  const plateMat = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.45 });

  if (kind === 'bus') {
    const liveries = [
      { color: '#15803d', name: 'হানিফ এন্টারপ্রাইজ' },
      { color: '#b91c1c', name: 'এনা ট্রান্সপোর্ট' },
      { color: '#1d4ed8', name: 'শ্যামলী পরিবহন' },
      { color: '#065f46', name: 'গ্রীন লাইন' },
    ];
    const pick = liveries[Math.floor(Math.random() * liveries.length)];
    const sideTex = createBusSideTexture(pick.color, pick.name, maxAnisotropy);
    const bodyMat = new THREE.MeshStandardMaterial({ color: pick.color, roughness: 0.35, metalness: 0.18 });
    const sideMat = new THREE.MeshStandardMaterial({ map: sideTex, roughness: 0.38 });

    const body = new THREE.Mesh(
      new THREE.BoxGeometry(2.3, 2.38, 7.6),
      [sideMat, sideMat, bodyMat, darkMat, bodyMat, bodyMat]
    );
    body.position.y = 1.64;
    body.castShadow = true;
    g.add(body);

    const windshield = new THREE.Mesh(new THREE.BoxGeometry(2.08, 0.95, 0.08), glassMat);
    windshield.position.set(0, 2.04, 3.81);
    g.add(windshield);

    const destBoard = new THREE.Mesh(
      new THREE.BoxGeometry(1.4, 0.24, 0.08),
      new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xf59e0b, emissiveIntensity: 0.35 })
    );
    destBoard.position.set(0, 2.66, 3.81);
    g.add(destBoard);

    const ac = new THREE.Mesh(
      new THREE.BoxGeometry(1.3, 0.25, 3.2),
      new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.5 })
    );
    ac.position.set(0, 2.94, 0);
    g.add(ac);

    [-0.82, 0.82].forEach((x) => {
      const hl = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.18, 0.08), hlMat);
      hl.position.set(x, 0.84, 3.82);
      const tl = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.22, 0.08), tlMat);
      tl.position.set(x, 0.92, -3.82);
      g.add(hl, tl);
    });

    [-1.08, 1.08].forEach((wx) => {
      [-2.3, 2.3].forEach((wz) => {
        const w = makeWheel(0.45, 0.28);
        w.position.set(wx, 0.45, wz);
        g.add(w);
      });
    });
  } else if (kind === 'opposite_truck') {
    const truckArtSide = createTruckArtPanelTexture('#facc15', '#15803d', 'মা বাবার দোয়া', maxAnisotropy);
    const truckArtBack = createTruckBackTexture('#dc2626', 'বিসমিল্লাহ · সাবধানে চলুন', maxAnisotropy);
    const crownTex = createTruckCrownTexture('আল্লাহু আকবার', maxAnisotropy);

    const cab = new THREE.Mesh(
      new THREE.BoxGeometry(2.02, 1.55, 1.4),
      new THREE.MeshStandardMaterial({ color: 0x2563eb, roughness: 0.4 })
    );
    cab.position.set(0, 1.24, 1.75);
    cab.castShadow = true;
    g.add(cab);

    const hood = new THREE.Mesh(
      new THREE.BoxGeometry(1.66, 0.88, 0.88),
      new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.35 })
    );
    hood.position.set(0, 0.9, 2.75);
    g.add(hood);

    const bullBar = new THREE.Mesh(
      new THREE.BoxGeometry(2.02, 0.28, 0.14),
      new THREE.MeshStandardMaterial({ color: 0x0f766e, roughness: 0.45 })
    );
    bullBar.position.set(0, 0.54, 3.22);
    g.add(bullBar);

    const windshield = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.62, 0.08), glassMat);
    windshield.position.set(0, 1.62, 2.46);
    g.add(windshield);

    const crown = new THREE.Mesh(
      new THREE.BoxGeometry(1.96, 0.52, 0.18),
      new THREE.MeshStandardMaterial({ map: crownTex, roughness: 0.4 })
    );
    crown.position.set(0, 2.26, 2.05);
    g.add(crown);

    const sideMat = new THREE.MeshStandardMaterial({ map: truckArtSide, roughness: 0.45 });
    const backMat = new THREE.MeshStandardMaterial({ map: truckArtBack, roughness: 0.45 });
    const woodMat = new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.75 });
    const cargo = new THREE.Mesh(
      new THREE.BoxGeometry(2.14, 1.5, 3.85),
      [sideMat, sideMat, woodMat, darkMat, woodMat, backMat]
    );
    cargo.position.set(0, 1.32, -0.95);
    cargo.castShadow = true;
    g.add(cargo);

    [-0.75, 0.75].forEach((x) => {
      const hl = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.16, 0.08), hlMat);
      hl.position.set(x, 0.78, 3.15);
      const tl = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.14, 0.08), tlMat);
      tl.position.set(x, 0.68, -2.9);
      g.add(hl, tl);
    });

    [-0.98, 0.98].forEach((wx) => {
      [-1.9, -0.8, 1.9].forEach((wz) => {
        const w = makeWheel(0.42, 0.26);
        w.position.set(wx, 0.42, wz);
        g.add(w);
      });
    });
  } else if (kind === 'cng') {
    // Authentic Bangladeshi Green CNG Auto-rickshaw
    const cngGreenMat = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.4 });
    const lowerBody = new THREE.Mesh(new THREE.BoxGeometry(1.32, 0.72, 2.18), cngGreenMat);
    lowerBody.position.set(0, 0.62, 0);
    lowerBody.castShadow = true;
    g.add(lowerBody);

    const frontNose = new THREE.Mesh(
      new THREE.BoxGeometry(0.95, 0.68, 0.55),
      new THREE.MeshStandardMaterial({ color: 0x166534, roughness: 0.45 })
    );
    frontNose.position.set(0, 0.64, 1.15);
    g.add(frontNose);

    const yellowMudguard = new THREE.Mesh(
      new THREE.BoxGeometry(0.42, 0.2, 0.44),
      new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.5 })
    );
    yellowMudguard.position.set(0, 0.45, 1.32);
    g.add(yellowMudguard);

    const windshield = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.56, 0.06), glassMat);
    windshield.position.set(0, 1.24, 0.85);
    windshield.rotation.x = -0.22;
    g.add(windshield);

    const canopy = new THREE.Mesh(
      new THREE.BoxGeometry(1.28, 0.62, 1.85),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.85 })
    );
    canopy.position.set(0, 1.32, -0.05);
    canopy.castShadow = true;
    g.add(canopy);

    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.16, 0.08), hlMat);
    hl.position.set(0, 0.74, 1.44);
    g.add(hl);

    [-0.42, 0.42].forEach((x) => {
      const tl = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.12, 0.06), tlMat);
      tl.position.set(x, 0.65, -1.1);
      g.add(tl);
    });

    const plate = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.12, 0.04), plateMat);
    plate.position.set(0, 0.42, -1.11);
    g.add(plate);

    const wF = makeWheel(0.24, 0.16);
    wF.position.set(0, 0.24, 1.08);
    const wL = makeWheel(0.24, 0.16);
    wL.position.set(-0.62, 0.24, -0.78);
    const wR = makeWheel(0.24, 0.16);
    wR.position.set(0.62, 0.24, -0.78);
    g.add(wF, wL, wR);
  } else if (kind === 'car') {
    // Bangladeshi Highway Private Car (Toyota Premio / Allion / Corolla)
    const carColors = [0xf8fafc, 0xcbd5e1, 0x334155, 0x991b1b];
    const cMat = new THREE.MeshStandardMaterial({
      color: carColors[Math.floor(Math.random() * carColors.length)],
      roughness: 0.24,
      metalness: 0.45,
    });

    const chassis = new THREE.Mesh(new THREE.BoxGeometry(1.74, 0.64, 4.15), cMat);
    chassis.position.set(0, 0.6, 0);
    chassis.castShadow = true;
    g.add(chassis);

    const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.56, 2.05), glassMat);
    cabin.position.set(0, 1.18, -0.15);
    cabin.castShadow = true;
    g.add(cabin);

    const roof = new THREE.Mesh(new THREE.BoxGeometry(1.46, 0.08, 1.5), cMat);
    roof.position.set(0, 1.48, -0.18);
    g.add(roof);

    [-0.62, 0.62].forEach((x) => {
      const hl = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.14, 0.08), hlMat);
      hl.position.set(x, 0.64, 2.08);
      const tl = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.16, 0.08), tlMat);
      tl.position.set(x, 0.7, -2.08);
      g.add(hl, tl);
    });

    const plate = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.12, 0.05), plateMat);
    plate.position.set(0, 0.48, -2.09);
    g.add(plate);

    [-0.84, 0.84].forEach((wx) => {
      [-1.28, 1.28].forEach((wz) => {
        const w = makeWheel(0.32, 0.2);
        w.position.set(wx, 0.32, wz);
        g.add(w);
      });
    });
  } else if (kind === 'micro') {
    // Bangladeshi Highway Microbus (Toyota HiAce / Noah)
    const microColors = [0xf8fafc, 0xd1d5db, 0x475569];
    const mMat = new THREE.MeshStandardMaterial({
      color: microColors[Math.floor(Math.random() * microColors.length)],
      roughness: 0.3,
      metalness: 0.35,
    });

    const body = new THREE.Mesh(new THREE.BoxGeometry(1.82, 1.45, 4.5), mMat);
    body.position.set(0, 1.05, 0);
    body.castShadow = true;
    g.add(body);

    const sideWinStrip = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.54, 3.3), glassMat);
    sideWinStrip.position.set(0, 1.32, -0.35);
    g.add(sideWinStrip);

    const windshield = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.66, 0.08), glassMat);
    windshield.position.set(0, 1.34, 2.26);
    g.add(windshield);

    [-0.65, 0.65].forEach((x) => {
      const hl = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.16, 0.08), hlMat);
      hl.position.set(x, 0.68, 2.26);
      const tl = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.32, 0.08), tlMat);
      tl.position.set(x, 0.86, -2.26);
      g.add(hl, tl);
    });

    const plate = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.14, 0.05), plateMat);
    plate.position.set(0, 0.56, -2.27);
    g.add(plate);

    [-0.88, 0.88].forEach((wx) => {
      [-1.42, 1.42].forEach((wz) => {
        const w = makeWheel(0.34, 0.22);
        w.position.set(wx, 0.34, wz);
        g.add(w);
      });
    });
  } else {
    // Rural Bangladeshi Nosimon
    const deck = new THREE.Mesh(
      new THREE.BoxGeometry(1.45, 0.45, 2.6),
      new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.8 })
    );
    deck.position.set(0, 0.6, -0.2);
    deck.castShadow = true;
    g.add(deck);

    const front = new THREE.Mesh(
      new THREE.BoxGeometry(1.0, 0.75, 0.9),
      new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.5 })
    );
    front.position.set(0, 0.95, 1.05);
    g.add(front);

    [-0.7, 0.7].forEach((wx) => {
      [-0.85, 0.85].forEach((wz) => {
        const w = makeWheel(0.28, 0.18);
        w.position.set(wx, 0.28, wz);
        g.add(w);
      });
    });
  }

  return outer;
}

export function createChaseBikeMesh(): THREE.Group {
  const bike = new THREE.Group();
  const frame = new THREE.Mesh(
    new THREE.BoxGeometry(0.32, 0.48, 1.5),
    new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.35 })
  );
  frame.position.y = 0.58;
  bike.add(frame);

  const rider = new THREE.Mesh(
    new THREE.BoxGeometry(0.42, 0.72, 0.42),
    new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.8 })
  );
  rider.position.set(0, 1.1, 0.1);
  bike.add(rider);

  const head = new THREE.Mesh(
    new THREE.SphereGeometry(0.18, 10, 10),
    new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.3 })
  );
  head.position.set(0, 1.6, 0.08);
  bike.add(head);

  const hl = new THREE.Mesh(
    new THREE.BoxGeometry(0.2, 0.15, 0.1),
    new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xfef08a, emissiveIntensity: 1 })
  );
  hl.position.set(0, 0.82, -0.78);
  bike.add(hl);

  [-0.56, 0.56].forEach((wz) => {
    const w = makeWheel(0.28, 0.12);
    w.position.set(0, 0.28, wz);
    bike.add(w);
  });

  return bike;
}

export function createRoadTree(): THREE.Group {
  const t = new THREE.Group();
  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.22, 0.34, 3.2, 7),
    new THREE.MeshStandardMaterial({ color: 0x5c4033, roughness: 0.92 })
  );
  trunk.position.y = 1.6;
  trunk.castShadow = true;
  t.add(trunk);

  const crownMat = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.85 });
  const c1 = new THREE.Mesh(new THREE.IcosahedronGeometry(1.75, 1), crownMat);
  c1.position.y = 3.7;
  c1.castShadow = true;
  const c2 = new THREE.Mesh(new THREE.IcosahedronGeometry(1.25, 1), crownMat);
  c2.position.set(0.65, 3.2, 0.4);
  t.add(c1, c2);
  return t;
}

export function createPalmTree(): THREE.Group {
  const p = new THREE.Group();
  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.14, 0.24, 5.4, 7),
    new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.9 })
  );
  trunk.position.y = 2.7;
  trunk.rotation.z = 0.06;
  trunk.castShadow = true;
  p.add(trunk);

  const frondMat = new THREE.MeshStandardMaterial({ color: 0x166534, roughness: 0.8 });
  for (let i = 0; i < 6; i++) {
    const ang = (i * Math.PI * 2) / 6;
    const frond = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.1, 0.35), frondMat);
    frond.position.set(Math.cos(ang) * 0.85 - 0.18, 5.35, Math.sin(ang) * 0.85);
    frond.rotation.y = -ang;
    frond.rotation.z = -0.25;
    p.add(frond);
  }
  return p;
}

export function createTongShop(label: string, maxAnisotropy = 4): THREE.Group {
  const s = new THREE.Group();
  const wall = new THREE.Mesh(
    new THREE.BoxGeometry(3.4, 2.3, 2.8),
    new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.85 })
  );
  wall.position.y = 1.15;
  wall.castShadow = true;
  s.add(wall);

  const roof = new THREE.Mesh(
    new THREE.BoxGeometry(3.9, 0.16, 3.5),
    new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.5, metalness: 0.3 })
  );
  roof.position.set(0, 2.38, 0.15);
  roof.rotation.x = 0.12;
  s.add(roof);

  const tex = createSignboardTexture('#064e3b', '#facc15', '#fef08a', label, 'চা · বিস্কুট · কলা', maxAnisotropy);
  const sign = new THREE.Mesh(
    new THREE.BoxGeometry(2.8, 0.85, 0.1),
    new THREE.MeshStandardMaterial({ map: tex, roughness: 0.45 })
  );
  sign.position.set(0, 2.78, 1.35);
  s.add(sign);

  return s;
}

export function createKilnChimney(): THREE.Group {
  const k = new THREE.Group();
  const base = new THREE.Mesh(
    new THREE.BoxGeometry(5.5, 2.2, 4.2),
    new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.92 })
  );
  base.position.y = 1.1;
  k.add(base);

  const chimney = new THREE.Mesh(
    new THREE.CylinderGeometry(0.45, 0.95, 11, 10),
    new THREE.MeshStandardMaterial({ color: 0x7f1d1d, roughness: 0.88 })
  );
  chimney.position.set(0, 6.5, 0);
  chimney.castShadow = true;
  k.add(chimney);
  return k;
}

export function createVillageHut(): THREE.Group {
  const h = new THREE.Group();
  const wall = new THREE.Mesh(
    new THREE.BoxGeometry(3.8, 2.2, 3.2),
    new THREE.MeshStandardMaterial({ color: 0xd6d3d1, roughness: 0.9 })
  );
  wall.position.y = 1.1;
  wall.castShadow = true;
  wall.receiveShadow = true;
  h.add(wall);

  const roof = new THREE.Mesh(
    new THREE.ConeGeometry(3.05, 1.35, 4),
    new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.65, metalness: 0.2 })
  );
  roof.rotation.y = Math.PI / 4;
  roof.position.y = 2.85;
  roof.castShadow = true;
  h.add(roof);
  return h;
}

export function createChandaBarricadeMesh(
  roadWidth: number,
  feeLabel: string,
  maxAnisotropy = 4
): { group: THREE.Group; pole: THREE.Mesh } {
  const g = new THREE.Group();

  const drumMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.5, metalness: 0.3 });
  [-roadWidth * 0.45, roadWidth * 0.45].forEach((dx) => {
    const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 1.1, 12), drumMat);
    drum.position.set(dx, 0.55, 0);
    drum.castShadow = true;
    g.add(drum);
  });

  const pole = new THREE.Mesh(
    new THREE.CylinderGeometry(0.09, 0.11, roadWidth + 1.2, 8),
    new THREE.MeshStandardMaterial({ color: 0xca8a04, roughness: 0.78 })
  );
  pole.rotation.z = Math.PI / 2;
  pole.position.set(0, 1.08, 0);
  pole.castShadow = true;
  g.add(pole);

  const flagMat = new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.8 });
  [-2.5, 0, 2.5].forEach((fx) => {
    const flag = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.4, 0.04), flagMat);
    flag.position.set(fx, 0.85, 0);
    g.add(flag);
  });

  [-roadWidth * 0.34, roadWidth * 0.32].forEach((mx) => {
    const body = new THREE.Mesh(
      new THREE.CylinderGeometry(0.24, 0.28, 1.15, 8),
      new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.8 })
    );
    body.position.set(mx, 0.58, -0.7);
    const head = new THREE.Mesh(
      new THREE.SphereGeometry(0.2, 8, 8),
      new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.7 })
    );
    head.position.set(mx, 1.32, -0.7);
    g.add(body, head);
  });

  const signTex = createSignboardTexture(
    '#7f1d1d',
    '#facc15',
    '#fef08a',
    'চাঁদার ব্যারিকেড',
    feeLabel,
    maxAnisotropy
  );
  const sign = new THREE.Mesh(
    new THREE.BoxGeometry(4.6, 1.25, 0.12),
    new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.4 })
  );
  sign.position.set(0, 3.2, 0);
  g.add(sign);

  return { group: g, pole };
}

export function createTollPlazaMesh(
  roadWidth: number,
  bridgeName: string,
  maxAnisotropy = 4
): { group: THREE.Group; arm: THREE.Mesh } {
  const g = new THREE.Group();
  const boothMat = new THREE.MeshStandardMaterial({ color: 0x065f46, roughness: 0.45 });

  [-roadWidth * 0.44, roadWidth * 0.44].forEach((bx) => {
    const booth = new THREE.Mesh(new THREE.BoxGeometry(1.5, 2.6, 2.8), boothMat);
    booth.position.set(bx, 1.3, 0);
    booth.castShadow = true;
    g.add(booth);
  });

  const canopyTex = createSignboardTexture(
    '#064e3b',
    '#fde047',
    '#ffffff',
    `${bridgeName} টোল প্লাজা`,
    'গতি ১৮ কিমির নিচে নামান',
    maxAnisotropy
  );
  const canopy = new THREE.Mesh(
    new THREE.BoxGeometry(roadWidth + 3.4, 1.4, 1.6),
    new THREE.MeshStandardMaterial({ map: canopyTex, roughness: 0.35 })
  );
  canopy.position.set(0, 3.9, 0);
  canopy.castShadow = true;
  g.add(canopy);

  const arm = new THREE.Mesh(
    new THREE.BoxGeometry(roadWidth * 0.8, 0.14, 0.14),
    new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.4 })
  );
  arm.position.set(0, 1.1, 1.1);
  g.add(arm);

  return { group: g, arm };
}

export function createRailwayCrossingMesh(
  roadWidth: number
): { group: THREE.Group; train: THREE.Group; lampMat: THREE.MeshStandardMaterial; gateArm: THREE.Group } {
  const g = new THREE.Group();

  const railMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.85, roughness: 0.25 });
  const sleeperMat = new THREE.MeshStandardMaterial({ color: 0x5c4033, roughness: 0.92 });
  for (let sx = -18; sx <= 18; sx += 1.4) {
    const sl = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.08, 2.7), sleeperMat);
    sl.position.set(sx, 0.05, 0);
    g.add(sl);
  }
  [-0.9, 0.9].forEach((rz) => {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(roadWidth + 38, 0.14, 0.16), railMat);
    rail.position.set(0, 0.11, rz);
    g.add(rail);
  });

  // Crossing Signal Post & Red Flashing Lamp
  const post = new THREE.Mesh(
    new THREE.CylinderGeometry(0.1, 0.12, 3.4, 8),
    new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.6 })
  );
  post.position.set(-roadWidth * 0.52, 1.7, 2.2);
  g.add(post);

  const lampMat = new THREE.MeshStandardMaterial({
    color: 0xef4444,
    emissive: 0xef4444,
    emissiveIntensity: 0.9,
  });
  const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.3, 12, 12), lampMat);
  lamp.position.set(-roadWidth * 0.52, 3.3, 2.2);
  g.add(lamp);

  // Hinged Red-White Railway Barrier Gate Arm (pivots down across road when train approaches)
  const gateArm = new THREE.Group();
  gateArm.position.set(-roadWidth * 0.5, 1.15, 2.2);
  const barRed = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.45 });
  const barWhite = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.45 });
  for (let s = 0; s < 8; s++) {
    const seg = new THREE.Mesh(
      new THREE.BoxGeometry(roadWidth / 8, 0.14, 0.12),
      s % 2 === 0 ? barRed : barWhite
    );
    seg.position.set((s + 0.5) * (roadWidth / 8), 0, 0);
    gateArm.add(seg);
  }
  gateArm.rotation.z = 1.15; // Raised open by default
  g.add(gateArm);

  // Bangladesh Railway Multi-Coach Passenger Train (Locomotive + 3 Coaches)
  const train = new THREE.Group();
  const locoMat = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.42 });
  const redStripeMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.45 });
  const coachMat = new THREE.MeshStandardMaterial({ color: 0x065f46, roughness: 0.42 });
  const winMat = new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xfef08a, emissiveIntensity: 0.35 });

  // Diesel Locomotive
  const loco = new THREE.Mesh(new THREE.BoxGeometry(11.5, 3.2, 2.4), locoMat);
  loco.position.set(16, 1.75, 0);
  loco.castShadow = true;
  const locoStripe = new THREE.Mesh(new THREE.BoxGeometry(11.56, 0.65, 2.44), redStripeMat);
  locoStripe.position.set(16, 1.4, 0);
  train.add(loco, locoStripe);

  // 3 Passenger Coaches behind locomotive
  for (let c = 0; c < 3; c++) {
    const cx = 3.2 - c * 12.6;
    const coach = new THREE.Mesh(new THREE.BoxGeometry(11.8, 3.05, 2.36), coachMat);
    coach.position.set(cx, 1.7, 0);
    coach.castShadow = true;
    const cStripe = new THREE.Mesh(new THREE.BoxGeometry(11.84, 0.55, 2.4), redStripeMat);
    cStripe.position.set(cx, 1.35, 0);
    train.add(coach, cStripe);

    for (let w = -4.2; w <= 4.2; w += 1.7) {
      const win = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.65, 2.42), winMat);
      win.position.set(cx + w, 2.1, 0);
      train.add(win);
    }
  }

  train.position.set(-62, 0, 0);
  g.add(train);

  return { group: g, train, lampMat, gateArm };
}

export function createThiefMesh(): ThiefRig {
  const group = new THREE.Group();
  const skinMat = new THREE.MeshStandardMaterial({ color: 0x7c4a26, roughness: 0.7 });
  const lungiMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.9 });
  const shirtMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.85 });

  // Articulated Legs (pivoted at hip y = 0.68)
  const makeLeg = (lx: number) => {
    const legPivot = new THREE.Group();
    legPivot.position.set(lx, 0.68, 0);
    const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.1, 0.42, 8), lungiMat);
    thigh.position.y = -0.21;
    const shin = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.065, 0.3, 8), skinMat);
    shin.position.y = -0.53;
    legPivot.add(thigh, shin);
    return legPivot;
  };
  const leftLeg = makeLeg(-0.12);
  const rightLeg = makeLeg(0.12);
  group.add(leftLeg, rightLeg);

  // Waist Lungi Fold & Torso
  const waist = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.24, 0.24, 10), lungiMat);
  waist.position.y = 0.72;
  const shirt = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.56, 0.28), shirtMat);
  shirt.position.y = 1.08;
  shirt.castShadow = true;

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 10), skinMat);
  head.position.y = 1.54;
  const gamcha = new THREE.Mesh(
    new THREE.BoxGeometry(0.4, 0.12, 0.38),
    new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.8 })
  );
  gamcha.position.y = 1.66;
  group.add(waist, shirt, head, gamcha);

  // Articulated Arms (pivoted at shoulder y = 1.28)
  const makeArm = (ax: number) => {
    const armPivot = new THREE.Group();
    armPivot.position.set(ax, 1.28, 0);
    const armMesh = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.48, 0.12), skinMat);
    armMesh.position.y = -0.22;
    armPivot.add(armMesh);
    return armPivot;
  };
  const leftArm = makeArm(-0.3);
  const rightArm = makeArm(0.3);
  group.add(leftArm, rightArm);

  // Woven Basket (shown in hands when carrying stolen cargo)
  const basket = new THREE.Mesh(
    new THREE.CylinderGeometry(0.28, 0.2, 0.38, 8),
    new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.85 })
  );
  basket.position.set(0, 1.05, 0.32);
  basket.visible = false;
  group.add(basket);

  return { group, leftLeg, rightLeg, leftArm, rightArm, basket };
}

export function createBananaTree(): THREE.Group {
  const b = new THREE.Group();
  const stem = new THREE.Mesh(
    new THREE.CylinderGeometry(0.14, 0.2, 2.2, 7),
    new THREE.MeshStandardMaterial({ color: 0x4d7c0f, roughness: 0.85 })
  );
  stem.position.y = 1.1;
  b.add(stem);

  const leafMat = new THREE.MeshStandardMaterial({ color: 0x65a30d, roughness: 0.78 });
  for (let i = 0; i < 5; i++) {
    const ang = (i * Math.PI * 2) / 5;
    const leaf = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.06, 0.42), leafMat);
    leaf.position.set(Math.cos(ang) * 0.72, 2.15, Math.sin(ang) * 0.72);
    leaf.rotation.y = -ang;
    leaf.rotation.z = -0.32;
    b.add(leaf);
  }
  return b;
}

export function createElectricPole(): THREE.Group {
  const p = new THREE.Group();
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.85 });
  const shaft = new THREE.Mesh(new THREE.BoxGeometry(0.22, 6.2, 0.22), poleMat);
  shaft.position.y = 3.1;
  shaft.castShadow = true;
  const arm = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.12, 0.14), poleMat);
  arm.position.y = 5.8;
  p.add(shaft, arm);
  return p;
}

export function createFarmStallMesh(
  roadWidth: number,
  maxAnisotropy = 4
): { group: THREE.Group; zoneMat: THREE.MeshBasicMaterial; farmerArm: THREE.Mesh } {
  const g = new THREE.Group();

  // Glowing green road stopping zone (matches chanda-truck.rasel.me green farm pad)
  const zoneMat = new THREE.MeshBasicMaterial({
    color: 0x22c55e,
    transparent: true,
    opacity: 0.42,
  });
  const zonePad = new THREE.Mesh(new THREE.PlaneGeometry(roadWidth * 0.92, 12), zoneMat);
  zonePad.rotation.x = -Math.PI / 2;
  zonePad.position.set(0, 0.14, 0);
  g.add(zonePad);

  // Roadside vegetable garden rows (on the left side of the village road)
  const soilMat = new THREE.MeshStandardMaterial({ color: 0x5c4033, roughness: 0.95 });
  const soilPatch = new THREE.Mesh(new THREE.BoxGeometry(10, 0.18, 16), soilMat);
  soilPatch.position.set(-roadWidth * 0.5 - 6.8, 0.05, 0);
  soilPatch.receiveShadow = true;
  g.add(soilPatch);

  const vegColors = [0xdc2626, 0x7c3aed, 0x16a34a, 0xca8a04];
  for (let r = 0; r < 4; r++) {
    const bushMat = new THREE.MeshStandardMaterial({ color: vegColors[r], roughness: 0.78 });
    for (let c = 0; c < 4; c++) {
      const plant = new THREE.Mesh(new THREE.IcosahedronGeometry(0.42, 0), bushMat);
      plant.position.set(-roadWidth * 0.5 - 4.0 - r * 1.8, 0.48, -5.2 + c * 3.4);
      plant.castShadow = true;
      g.add(plant);
    }
  }

  // Stacked vegetable crates next to farmer
  const crateMat = new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.85 });
  for (let i = 0; i < 6; i++) {
    const crate = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.5, 0.8), crateMat);
    crate.position.set(
      -roadWidth * 0.5 - 2.3 - (i % 2) * 0.9,
      0.32 + Math.floor(i / 2) * 0.5,
      -2.2 + (i % 3) * 0.95
    );
    crate.castShadow = true;
    g.add(crate);
  }

  // Waving Bangladeshi Farmer
  const farmerGroup = new THREE.Group();
  const lungi = new THREE.Mesh(
    new THREE.CylinderGeometry(0.24, 0.28, 0.75, 8),
    new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.85 })
  );
  lungi.position.y = 0.38;
  const shirt = new THREE.Mesh(
    new THREE.BoxGeometry(0.5, 0.6, 0.3),
    new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.8 })
  );
  shirt.position.y = 1.05;
  const head = new THREE.Mesh(
    new THREE.SphereGeometry(0.2, 10, 10),
    new THREE.MeshStandardMaterial({ color: 0x8d5524, roughness: 0.7 })
  );
  head.position.y = 1.54;
  const gamcha = new THREE.Mesh(
    new THREE.BoxGeometry(0.45, 0.14, 0.36),
    new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.85 })
  );
  gamcha.position.set(0, 1.32, 0);

  const farmerArm = new THREE.Mesh(
    new THREE.BoxGeometry(0.14, 0.56, 0.14),
    new THREE.MeshStandardMaterial({ color: 0x8d5524, roughness: 0.7 })
  );
  farmerArm.position.set(0.32, 1.25, 0);
  farmerGroup.add(lungi, shirt, head, gamcha, farmerArm);
  farmerGroup.position.set(-roadWidth * 0.5 - 2.1, 0, 2.2);
  farmerGroup.rotation.y = Math.PI / 2;
  g.add(farmerGroup);

  // Roadside Farm Signboard
  const signTex = createSignboardTexture(
    '#f6efe0',
    '#14532d',
    '#15803d',
    'গ্রামের সবজি ক্ষেত',
    'এখানে থেমে সবজি কিনুন',
    maxAnisotropy
  );
  const post = new THREE.Mesh(
    new THREE.CylinderGeometry(0.08, 0.08, 2.6, 8),
    new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.85 })
  );
  post.position.set(-roadWidth * 0.5 - 2.3, 1.3, -5.5);
  const board = new THREE.Mesh(
    new THREE.BoxGeometry(3.2, 1.35, 0.12),
    new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.45 })
  );
  board.position.set(-roadWidth * 0.5 - 2.3, 2.5, -5.5);
  board.rotation.y = 0.38;
  g.add(post, board);

  return { group: g, zoneMat, farmerArm };
}

export function renderVehicleThumbnails(
  vehicles: VehicleSpec[],
  defaultCargo: CargoSelection[]
): Record<string, string> {
  const result: Record<string, string> = {};
  try {
    const w = 320;
    const h = 180;
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, preserveDrawingBuffer: true });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.setSize(w, h, false);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x2d1f16);

    const hemi = new THREE.HemisphereLight(0xfffbeb, 0x44403c, 1.45);
    scene.add(hemi);
    const dir = new THREE.DirectionalLight(0xfff3d6, 2.1);
    dir.position.set(-6, 9, -6);
    scene.add(dir);

    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(40, 40).rotateX(-Math.PI / 2),
      new THREE.MeshStandardMaterial({ color: 0x3b4d2b, roughness: 0.9 })
    );
    scene.add(floor);

    const cam = new THREE.PerspectiveCamera(34, w / h, 0.1, 80);

    for (const v of vehicles) {
      const rig = createBangladeshiTruck(v, defaultCargo, 2);
      scene.add(rig.group);
      const dist = v.id === 'pickup' ? 6.2 : 8.2;
      cam.position.set(-dist * 0.72, dist * 0.38, -dist * 0.78);
      cam.lookAt(0, 1.25, 0.25);
      renderer.render(scene, cam);
      result[v.id] = renderer.domElement.toDataURL('image/jpeg', 0.86);
      scene.remove(rig.group);
    }

    renderer.dispose();
  } catch {
    // Graceful fallback if offscreen WebGL is unavailable
  }
  return result;
}

