import { world, system } from "@minecraft/server";

// Variabel global penampung speed dari Flutter (km/h)
let currentTrainerSpeedKmh = 0.0;
let tickCount = 0;

// Konversi Kecepatan Real-World (km/h) ke Movement Value Minecraft Bedrock
function kmhToMcMovement(speedKmh) {
  if (speedKmh <= 0.1) return 0.0;
  // Formula scaling linear
  let baseMovement = (speedKmh / 100.0) * 1.2; 
  return Math.min(baseMovement, 1.5); // Cap maksimal biar gak ngebug
}

// Keep the bike moving without requiring the rider to hold forward. Bedrock's
// input_ground_controlled component only moves when a control is pressed, so
// drive the vehicle physics directly from the rider's horizontal look vector.
function driveBike(vehicle, player, speedKmh) {
  const targetSpeed = Math.max(0, speedKmh) / 3.6; // blocks / second
  const look = player.getViewDirection();
  const horizontalLength = Math.hypot(look.x, look.z);
  if (targetSpeed <= 0.03 || horizontalLength < 0.001) {
    const velocity = vehicle.getVelocity();
    vehicle.applyImpulse({ x: -velocity.x, y: 0, z: -velocity.z });
    return;
  }

  const desiredX = (look.x / horizontalLength) * targetSpeed;
  const desiredZ = (look.z / horizontalLength) * targetSpeed;
  const velocity = vehicle.getVelocity();
  vehicle.applyImpulse({
    x: (desiredX - velocity.x) * 0.5,
    y: 0,
    z: (desiredZ - velocity.z) * 0.5,
  });
}

// Tick Loop Minecraft (Jalan tiap 2 ticks / 0.1 detik)
system.runInterval(() => {
  tickCount += 2;
  for (const player of world.getAllPlayers()) {
    // Cek apakah player lagi menunggangi sesuatu
    const ridingComp = player.getComponent("minecraft:riding");
    
    if (ridingComp) {
      // Di Script API modern, gunain 'entityRiddenOn' (fallback ke 'entityToRide' kalo versi lama)
      const vehicle = ridingComp.entityRidingOn ?? ridingComp.entityRiddenOn ?? ridingComp.entityToRide;
      
      if (vehicle && vehicle.typeId === "trainercraft:bike") {
        // Action-bar HUD: visible only while riding this bike.
        if (tickCount % 10 === 0) {
          player.onScreenDisplay.setActionBar(`§bTrainerCraft §7| §f${Math.max(0, currentTrainerSpeedKmh).toFixed(1)} km/h`);
        }
        const movementComp = vehicle.getComponent("minecraft:movement");
        
        if (movementComp) {
          const mcSpeed = kmhToMcMovement(currentTrainerSpeedKmh);
          movementComp.setCurrentValue(mcSpeed);
          driveBike(vehicle, player, currentTrainerSpeedKmh);
        }
      } else if (tickCount % 10 === 0) {
        player.onScreenDisplay.setActionBar("");
      }
    } else if (tickCount % 10 === 0) {
      player.onScreenDisplay.setActionBar("");
    }
  }
}, 2);

// Listener pesan WebSocket / Command dari Flutter
system.afterEvents.scriptEventReceive.subscribe((event) => {
  if (event.id === "trainercraft:set_speed") {
    const speedVal = parseFloat(event.message);
    if (!isNaN(speedVal)) {
      currentTrainerSpeedKmh = speedVal;
    }
  }
});
