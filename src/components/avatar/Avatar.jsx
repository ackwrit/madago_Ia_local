
import { useEffect, useRef } from "react";
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import {
  VRMLoaderPlugin,
  VRMUtils,
} from "@pixiv/three-vrm";

import madyModel from "../../assets/avatar/Mady.vrm";

export default function Avatar() {
  const containerRef = useRef(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let currentVrm = null;
    let animationId;
    let blinkTimeout;
    let blinkEndTimeout;
    let disposed = false;

    const clock = new THREE.Clock();

    // SCÈNE
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0xf3f3f3);

    // CAMÉRA : ZOOM CONSERVÉ
    const camera = new THREE.PerspectiveCamera(
      30,
      container.clientWidth / container.clientHeight,
      0.1,
      100
    );

    camera.position.set(0, 1.95, 0.68);
    camera.lookAt(0, 1.55, 0);

    // RENDU
    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
    });

    renderer.setPixelRatio(
      Math.min(window.devicePixelRatio, 2)
    );

    renderer.setSize(
      container.clientWidth,
      container.clientHeight
    );

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    container.appendChild(renderer.domElement);

    // LUMIÈRES
    scene.add(new THREE.AmbientLight(0xffffff, 1.5));

    const light = new THREE.DirectionalLight(0xffffff, 2);
    light.position.set(1, 2, 3);
    scene.add(light);

    // OS DU PERSONNAGE
    const bones = {};
    const baseRotations = {};

    const boneNames = [
      "hips",
      "spine",
      "chest",
      "upperChest",
      "neck",
      "head",
      "leftShoulder",
      "rightShoulder",
      "leftUpperArm",
      "rightUpperArm",
      "leftLowerArm",
      "rightLowerArm",
      "leftHand",
      "rightHand",
    ];

    // CHARGEMENT VRM
    const loader = new GLTFLoader();

    loader.register(
      (parser) => new VRMLoaderPlugin(parser)
    );

    loader.load(
      madyModel,
      (gltf) => {
        if (disposed) return;

        currentVrm = gltf.userData.vrm;

        VRMUtils.removeUnnecessaryVertices(gltf.scene);
        VRMUtils.combineSkeletons(gltf.scene);

        scene.add(currentVrm.scene);

        currentVrm.scene.rotation.y = 0;

        const humanoid = currentVrm.humanoid;

        boneNames.forEach((name) => {
          const bone = humanoid.getNormalizedBoneNode(name);

          if (bone) {
            bones[name] = bone;
          }
        });

        // POSTURE DE BASE : BRAS ABAISSÉS
        if (bones.leftUpperArm) {
          bones.leftUpperArm.rotation.z = -0.5;
        }

        if (bones.rightUpperArm) {
          bones.rightUpperArm.rotation.z = 0.5;
        }

        if (bones.leftLowerArm) {
          bones.leftLowerArm.rotation.z = -0.15;
        }

        if (bones.rightLowerArm) {
          bones.rightLowerArm.rotation.z = 0.15;
        }

        // MÉMORISER LES ROTATIONS INITIALES
        boneNames.forEach((name) => {
          if (bones[name]) {
            baseRotations[name] = bones[name].rotation.clone();
          }
        });

        console.log("Mady chargée :", bones);
      },
      undefined,
      (error) => {
        console.error(
          "Erreur de chargement du VRM :",
          error
        );
      }
    );

    // CLIGNEMENT DES YEUX
    function scheduleBlink() {
      if (disposed) return;

      const delay = 2500 + Math.random() * 3000;

      blinkTimeout = setTimeout(() => {
        if (!currentVrm?.expressionManager) {
          scheduleBlink();
          return;
        }

        currentVrm.expressionManager.setValue("blink", 1);

        blinkEndTimeout = setTimeout(() => {
          currentVrm?.expressionManager?.setValue("blink", 0);
          scheduleBlink();
        }, 150);
      }, delay);
    }

    scheduleBlink();

    // ANIMATION PRINCIPALE
    function animate() {
      animationId = requestAnimationFrame(animate);

      const delta = clock.getDelta();
      const elapsed = clock.elapsedTime;

      if (currentVrm) {
        currentVrm.update(delta);

        // RESPIRATION LÉGÈRE
        const breathing = Math.sin(elapsed * 1.3) * 0.008;

        if (bones.chest && baseRotations.chest) {
          bones.chest.rotation.x =
            baseRotations.chest.x + breathing;
        } else if (bones.spine && baseRotations.spine) {
          bones.spine.rotation.x =
            baseRotations.spine.x + breathing;
        }

        // MOUVEMENT DOUX DES BRAS
        const armMovement = Math.sin(elapsed * 1.2) * 0.04;
        const forearmMovement = Math.sin(elapsed * 1.2 + 0.5) * 0.025;

        if (bones.leftUpperArm && baseRotations.leftUpperArm) {
          bones.leftUpperArm.rotation.z =
            baseRotations.leftUpperArm.z + armMovement;
        }

        if (bones.rightUpperArm && baseRotations.rightUpperArm) {
          bones.rightUpperArm.rotation.z =
            baseRotations.rightUpperArm.z - armMovement;
        }

        if (bones.leftLowerArm && baseRotations.leftLowerArm) {
          bones.leftLowerArm.rotation.z =
            baseRotations.leftLowerArm.z + forearmMovement;
        }

        if (bones.rightLowerArm && baseRotations.rightLowerArm) {
          bones.rightLowerArm.rotation.z =
            baseRotations.rightLowerArm.z - forearmMovement;
        }

        currentVrm.scene.rotation.y = 0;
      }

      renderer.render(scene, camera);
    }

    animate();

    // REDIMENSIONNEMENT
    const resizeObserver = new ResizeObserver(() => {
      if (!container.clientWidth || !container.clientHeight) {
        return;
      }

      camera.aspect =
        container.clientWidth / container.clientHeight;

      camera.updateProjectionMatrix();

      renderer.setSize(
        container.clientWidth,
        container.clientHeight
      );
    });

    resizeObserver.observe(container);

    // NETTOYAGE
    return () => {
      disposed = true;

      cancelAnimationFrame(animationId);

      clearTimeout(blinkTimeout);
      clearTimeout(blinkEndTimeout);

      resizeObserver.disconnect();

      renderer.dispose();

      if (container.contains(renderer.domElement)) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  return (
    <div
      ref={containerRef}
      style={{
        width: "100%",
        height: "100%",
        overflow: "hidden",
      }}
    />
  );
}
