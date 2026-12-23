import type { Spot } from '../neighbourhood'
import { RIVER } from '../neighbourhood'
import type { Act, Actor, Casting, Mood } from './casting'
import { isRainy, shouldAppear } from './casting'
import { POSE, turnFrom } from './figure'
import type { Triple } from './figureMesh'
import { clap, listen, lookTowards, rest, sip, sitDown, talk } from './gestures'
import { createBasis } from './jointFrames'
import type { JointFrames } from './jointFrames'
import { toWorld } from './obstacles'
import { JOINT } from './physique'
import { ROD_LENGTH, sketchFishingRod, sketchGuitar, sketchTray } from './sketchProps'
import { pickFrom, randomBetween } from '../random'

const SEAT = 0.45
const ORIGIN: Triple = [0, 0, 0]
const basis = createBasis()

type Behave = (actor: Actor, mood: Mood) => void

function stationed(actor: Actor, spot: Spot, localX: number, localZ: number, localTurn: number, behave: Behave, keenness: (mood: Mood) => number = () => 1): Act {
  const { x, y, z } = toWorld(spot, localX, localZ)
  actor.figure.placeAt(x, y, z, spot.turn + localTurn)
  return {
    update(mood) {
      actor.figure.isWanted = shouldAppear(actor, mood, keenness(mood))
      behave(actor, mood)
      if (isRainy(mood) && actor.figure.hasUmbrella && actor.figure.footing === 'standing') actor.figure.raiseUmbrella()
      else actor.figure.lowerUmbrella()
    },
  }
}

const eveningCrowd = (mood: Mood) => (0.85 + mood.nightShare * 0.4) * (isRainy(mood) ? 0.5 : 1)
const fairWeather = (mood: Mood) => (0.92 + mood.nightShare * 0.3) * (isRainy(mood) ? 0.22 : 1)
const always = () => 1.6

export function fillCafe(casting: Casting, spot: Spot): Act[] {
  const acts: Act[] = []
  for (const table of [-1.3, 1.3]) {
    const seats = [0.75, -0.75].map((z, index) => ({
      z,
      turn: index === 0 ? Math.PI : 0,
      actor: casting.enlist(casting.nextRank(), { held: casting.random() < 0.6 ? 'cup' : undefined, isFree: false, isBare: true, age: casting.random() < 0.2 ? 'elder' : 'adult' }),
    }))
    seats.forEach(({ z, turn, actor }, index) => {
      const partner = seats[1 - index].actor
      acts.push(
        stationed(actor, spot, table, z * 1.04, turn, ({ figure, seed, look }, mood) => {
          sitDown(figure, SEAT, mood.elapsed, seed)
          lookTowards(figure, partner.figure.x, partner.figure.z)
          figure.aim[POSE.headYaw] += Math.sin(mood.elapsed * 0.33 + seed) * 0.4
          const isSpeaking = Math.floor(mood.elapsed / 5 + seats[0].actor.seed) % 2 === index
          figure.holdHand('left', 0.13, 0.79, 0.4)
          figure.holdHand('right', -0.14, look.held === 'cup' ? 0.83 : 0.79, 0.38)
          if (look.held === 'cup' && sip(figure, mood.elapsed, seed)) return
          if (isSpeaking) {
            const beat = Math.sin(mood.elapsed * 2.9 + seed)
            figure.holdHand('left', 0.2 + beat * 0.05, 0.98 + beat * 0.07, 0.36)
            figure.aim[POSE.lean] += 0.05
          }
        }, fairWeather)
      )
    })
  }
  return acts
}

export function waitTables(casting: Casting, spot: Spot): Act[] {
  const actor = casting.enlist(0.3, { trade: 'waiter', isBare: true }, canvas => sketchTray(canvas))
  const act = stationed(actor, spot, 0, -0.35, 0, ({ figure, seed }, mood) => {
    rest(figure, mood.elapsed, seed)
    const visit = Math.sin(mood.elapsed * 0.22 + seed)
    const target = toWorld(spot, visit > 0 ? 0.28 : -0.28, -1.25)
    const gapX = target.x - figure.x
    const gapZ = target.z - figure.z
    const share = 1 - Math.exp(-1.6 * mood.frameTime)
    figure.x += gapX * share
    figure.z += gapZ * share
    figure.heading = spot.turn + visit * 0.9
    figure.aim[POSE.lean] = 0.1
    figure.holdHand('left', 0.24, 1.16 * figure.physique.scale, 0.26)
  }, fairWeather)
  return [
    {
      update: act.update,
      finish(frames) {
        const { figure } = actor
        if (figure.presence === 0) return
        figure.beginFrames(frames)
        const [palm] = figure.hands
        turnFrom(basis, figure.heading, 0, 0)
        frames.write(JOINT.held, basis, palm.x, palm.y + 0.035, palm.z, ORIGIN)
      },
    },
  ]
}

export function keepStall(casting: Casting, spot: Spot): Act[] {
  const seller = casting.enlist(0.2 + casting.nextRank() * 0.4, { trade: 'seller', isBare: true })
  const acts = [
    stationed(seller, spot, 0.1, -0.86, 0, ({ figure, seed }, mood) => {
      rest(figure, mood.elapsed, seed)
      const { scale } = figure.physique
      const busy = Math.sin(mood.elapsed * 0.31 + seed)
      figure.aim[POSE.lean] += 0.1
      figure.aim[POSE.headPitch] = busy > 0 ? 0.34 : 0.02
      if (busy > 0) {
        figure.holdHand('left', 0.18, 0.98 * scale, 0.42)
        figure.holdHand('right', -0.12 + Math.sin(mood.elapsed * 1.9) * 0.16, 1.02 * scale, 0.44)
      } else talk(figure, mood.elapsed, seed)
    }, always),
  ]
  const shoppers = casting.random() < 0.6 ? [-0.62, 0.55] : [0.12]
  for (const x of shoppers) {
    const actor = casting.enlist(casting.nextRank(), { age: pickFrom(casting.random, ['adult', 'adult', 'elder']) })
    acts.push(
      stationed(actor, spot, x, 1.05 + casting.random() * 0.15, Math.PI + randomBetween(casting.random, -0.2, 0.2), ({ figure, seed }, mood) => {
        rest(figure, mood.elapsed, seed)
        const { scale } = figure.physique
        const interest = Math.sin(mood.elapsed * 0.27 + seed)
        figure.aim[POSE.headPitch] = interest > -0.2 ? 0.4 : 0
        if (interest > 0.35) {
          figure.aim[POSE.lean] += 0.16
          figure.holdHand('left', 0.08 + interest * 0.12, 0.99 * scale, 0.46)
        } else listen(figure, mood.elapsed, seed)
      }, eveningCrowd)
    )
  }
  return acts
}

export function tendGrill(casting: Casting, spot: Spot): Act[] {
  const cook = casting.enlist(0.05, { trade: 'cook', isBare: true })
  const acts = [
    stationed(cook, spot, 0, -0.72, 0, ({ figure, seed }, mood) => {
      rest(figure, mood.elapsed, seed)
      const { scale } = figure.physique
      const beat = mood.elapsed * 2.1
      figure.aim[POSE.headPitch] = 0.46
      figure.aim[POSE.headYaw] = Math.sin(mood.elapsed * 0.4) * 0.35
      figure.aim[POSE.lean] += 0.1
      figure.holdHand('right', -0.1 + Math.sin(mood.elapsed * 0.6) * 0.24, (1.06 + Math.max(0, Math.sin(beat)) * 0.07) * scale, 0.34)
      figure.holdHand('left', 0.24, 1 * scale, 0.14)
    }, always),
  ]
  ;[0, 1, 2, 3].forEach(place => {
    const actor = casting.enlist(casting.nextRank(), { age: place === 2 ? 'child' : 'adult' })
    acts.push(
      stationed(actor, spot, 0.1 + place * 0.24, 1.22 + place * 0.72, Math.PI + 0.32, ({ figure, seed }, mood) => {
        rest(figure, mood.elapsed, seed)
        if (place % 2 === 0) listen(figure, mood.elapsed, seed)
      }, eveningCrowd)
    )
  })
  return acts
}

export function gatherAtKiosk(casting: Casting, spot: Spot): Act[] {
  return [-0.55, 0.15, 0.95].map((x, index) => {
    const actor = casting.enlist(casting.nextRank(), { held: index === 2 ? 'cup' : undefined, isBare: index === 2, isFree: index !== 2 })
    const localTurn = index === 2 ? Math.PI + 1.1 : Math.PI - 0.12
    return stationed(actor, spot, x, index === 2 ? 1.95 : 1.62, localTurn, ({ figure, seed }, mood) => {
      rest(figure, mood.elapsed, seed)
      const { scale } = figure.physique
      if (index === 0) talk(figure, mood.elapsed, seed)
      if (index === 1) figure.holdHand('left', 0.12, 1.02 * scale, 0.4 * scale)
      if (index === 2) figure.holdHand('right', -0.12 * scale, (Math.sin(mood.elapsed * 0.5 + seed) > 0.8 ? 1.36 : 1.08) * scale, 0.24 * scale)
    }, eveningCrowd)
  })
}

export function playFado(casting: Casting, spot: Spot): Act[] {
  const singer = casting.enlist(0.03, { trade: 'fadoSinger', isBare: true })
  const player = casting.enlist(0.04, { trade: 'fadoPlayer', isBare: true }, (canvas, { physique }) => sketchGuitar(canvas, physique))
  const stage = 0.027
  const acts = [
    stationed(singer, spot, -0.1, 0.02, 0.05, ({ figure }, mood) => {
      figure.relax()
      figure.poseRate = 4
      const { scale } = figure.physique
      const swell = Math.sin(mood.elapsed * 0.55)
      figure.aim[POSE.headPitch] = -0.16 - Math.max(0, swell) * 0.2
      figure.aim[POSE.headYaw] = Math.sin(mood.elapsed * 0.24) * 0.3
      figure.aim[POSE.lean] = -0.05
      figure.aim[POSE.sway] = Math.sin(mood.elapsed * 0.9) * 0.05
      figure.holdHand('left', 0.12 + Math.max(0, swell) * 0.32, (1.12 + Math.max(0, swell) * 0.16) * scale, 0.26 * scale)
      figure.holdHand('right', -0.12 - Math.max(0, swell) * 0.26, (1.1 + Math.max(0, swell) * 0.1) * scale, 0.27 * scale)
    }, mood => (isRainy(mood) ? 0 : 3)),
    stationed(player, spot, 0.45, -0.6, -0.1, ({ figure }, mood) => {
      figure.relax()
      const seat = 0.63
      figure.footing = 'seated'
      figure.poseRate = 16
      figure.seatedReach = 0.3
      figure.footLift = 0
      const { scale, waist, hip, belly } = figure.physique
      figure.aim[POSE.hipHeight] = seat + 0.07
      figure.aim[POSE.lean] = 0.08
      figure.aim[POSE.headPitch] = 0.22 + Math.sin(mood.elapsed * 1.6) * 0.05
      figure.aim[POSE.headYaw] = 0.25
      const lap = seat + 0.07 + waist - hip
      const strum = Math.sin(mood.elapsed * 9.4) * 0.045
      const chord = Math.floor(mood.elapsed * 0.8) % 3
      figure.holdHand('right', -0.05 * scale, lap + (0.09 + strum) * scale, 0.3 * scale + belly * 0.12)
      figure.holdHand('left', (0.28 + chord * 0.05) * scale, lap + (0.2 + chord * 0.016) * scale, 0.24 * scale + belly * 0.1)
    }, mood => (isRainy(mood) ? 0 : 3)),
  ]
  for (const { figure } of [singer, player]) figure.y += stage
  const listeners = 8
  for (let index = 0; index < listeners; index++) {
    const angle = -1.02 + (index / (listeners - 1)) * 2.04
    const isBesideDanceFloor = angle > -0.2 && angle < 0.9
    const looseReach = 2.55 + (index % 2) * 0.55 + casting.random() * 0.25
    const reach = isBesideDanceFloor ? 1.7 + (index % 2) * 0.1 : looseReach
    const actor = casting.enlist(casting.nextRank(), { age: index === 2 ? 'child' : pickFrom(casting.random, ['adult', 'adult', 'elder']) })
    acts.push(
      stationed(actor, spot, Math.sin(angle) * reach, Math.cos(angle) * reach, Math.PI + angle, ({ figure, seed }, mood) => {
        rest(figure, mood.elapsed, seed)
        figure.aim[POSE.headYaw] *= 0.35
        const isApplause = (mood.elapsed + seed * 0.02) % 26 > 21.5
        if (isApplause && !isRainy(mood)) clap(figure, mood.elapsed, seed)
        else {
          listen(figure, mood.elapsed, seed)
          figure.aim[POSE.sway] += Math.sin(mood.elapsed * 0.9 + seed * 0.1) * 0.05
        }
      }, mood => (isRainy(mood) ? 0.15 : 0.9 + mood.nightShare * 0.45))
    )
  }
  return acts
}

export function castLine(casting: Casting, spot: Spot): Act[] {
  const waterDrop = spot.position.y - RIVER.level + 1.75
  const actor = casting.enlist(casting.nextRank(), { trade: 'fisher', isBare: true }, canvas => sketchFishingRod(canvas, waterDrop))
  let bob = 0
  const act = stationed(actor, spot, 0, -0.35, 0, ({ figure, seed }, mood) => {
    bob = Math.sin(mood.elapsed * 1.1 + seed) * 0.02
    rest(figure, mood.elapsed, seed)
    const { scale } = figure.physique
    figure.stagger = 0.08
    figure.aim[POSE.headPitch] = 0.18
    figure.holdHand('right', -0.12 * scale, 1.0 * scale, 0.22 * scale)
    figure.holdHand('left', 0.02 * scale, 1.12 * scale, 0.42 * scale)
  }, mood => (isRainy(mood) ? 0.6 : 1.1))
  return [
    {
      update: act.update,
      finish(frames: JointFrames) {
        const { figure } = actor
        if (figure.presence === 0) return
        figure.beginFrames(frames)
        const [, grip] = figure.hands
        const lift = -0.34 + bob
        turnFrom(basis, figure.heading, lift, 0)
        frames.write(JOINT.held, basis, grip.x, grip.y, grip.z, ORIGIN)
        const reach = ROD_LENGTH
        const tipX = grip.x + basis[6] * reach
        const tipY = grip.y + basis[7] * reach - 0.06
        const tipZ = grip.z + basis[8] * reach
        turnFrom(basis, 0, 0, 0)
        const drop = figure.y - RIVER.level
        frames.write(JOINT.spare, basis, tipX, tipY, tipZ, ORIGIN, 1, (tipY - figure.y + drop) / waterDrop, 1)
      },
    },
  ]
}

export function takeInView(casting: Casting, spot: Spot, index: number): Act[] {
  const isPair = index % 2 === 0
  return (isPair ? [-0.3, 0.3] : [0]).map((x, place) => {
    const actor = casting.enlist(casting.nextRank(), { held: index % 3 === 1 && place === 0 ? 'camera' : undefined })
    const isPhotographer = actor.look.held === 'camera'
    return stationed(actor, spot, x, 0, isPair ? -x * 0.4 : 0, ({ figure, seed }, mood) => {
      rest(figure, mood.elapsed, seed)
      const { scale, chin, headHeight } = figure.physique
      if (isPhotographer) {
        const isAiming = Math.sin(mood.elapsed * 0.35 + seed) > -0.3
        figure.holdHand('right', -0.05, isAiming ? chin + headHeight * 0.36 : 1.05 * scale, isAiming ? 0.25 : 0.24)
        figure.holdHand('left', 0.07, isAiming ? chin + headHeight * 0.3 : 1.02 * scale, isAiming ? 0.25 : 0.22)
        figure.aim[POSE.headYaw] *= isAiming ? 0.15 : 1
        return
      }
      if (Math.sin(mood.elapsed * 0.21 + seed) > 0.55) {
        figure.holdHand('left', 0.24, 1.34 * scale, 0.5 * scale)
        figure.aim[POSE.headYaw] = 0.3
      } else listen(figure, mood.elapsed, seed)
    }, mood => (isRainy(mood) ? 0.55 : 1))
  })
}

export function shareBench(casting: Casting, spot: Spot, index: number): Act[] {
  const places = index % 3 === 0 ? [-0.32, 0.3] : index % 3 === 1 ? [0.18] : [-0.26, 0.28]
  return places.map((x, place) => {
    const actor = casting.enlist(casting.nextRank(), { age: pickFrom(casting.random, ['adult', 'elder', 'elder']), held: casting.random() < 0.25 ? 'phone' : undefined, isFree: false, isBare: true })
    return stationed(actor, spot, x, 0.02, 0, ({ figure, seed, look }, mood) => {
      sitDown(figure, SEAT, mood.elapsed, seed)
      if (look.held === 'phone') {
        figure.holdHand('right', -0.08, 0.86, 0.33)
        figure.aim[POSE.headPitch] = 0.44
      } else if (places.length > 1) figure.aim[POSE.headYaw] = (place === 0 ? 0.55 : -0.55) + Math.sin(mood.elapsed * 0.4 + seed) * 0.35
    }, fairWeather)
  })
}

export function sitOnDoorstep(casting: Casting, spot: Spot): Act[] {
  const actor = casting.enlist(0.22, { age: 'elder', isBare: true, isFree: false })
  return [
    stationed(actor, spot, 0, 0.06, 0, ({ figure, seed }, mood) => {
      sitDown(figure, 0.24, mood.elapsed, seed)
      figure.seatedReach = 0.42
      figure.aim[POSE.lean] += 0.14
    }, fairWeather),
  ]
}

export function leanFromWindow(casting: Casting, spot: Spot): Act[] {
  const actor = casting.enlist(casting.nextRank(), { trade: 'neighbour', isBare: true, age: casting.random() < 0.6 ? 'elder' : 'adult' })
  const { physique, figure } = actor
  const act = stationed(actor, spot, 0, -0.24, 0, ({ seed }, mood) => {
    rest(figure, mood.elapsed, seed)
    figure.aim[POSE.lean] = 0.36
    figure.aim[POSE.headPitch] = 0.05 + Math.sin(mood.elapsed * 0.3 + seed) * 0.15
    figure.aim[POSE.headYaw] = Math.sin(mood.elapsed * 0.24 + seed) * 0.8
    const isWaving = Math.sin(mood.elapsed * 0.19 + seed) > 0.86
    figure.holdHand('left', 0.17, physique.waist + 0.06, 0.34)
    if (isWaving) figure.holdHand('right', -0.32 + Math.sin(mood.elapsed * 7) * 0.09, physique.shoulder + 0.28, 0.3)
    else figure.holdHand('right', -0.16, physique.waist + 0.06, 0.34)
  }, mood => (isRainy(mood) ? 0.5 : 1.2))
  figure.y -= physique.waist
  return [act]
}

export interface Meeting {
  x: number
  y: number
  z: number
}

export function meetAndChat(casting: Casting, { x, y, z }: Meeting, size: number): Act[] {
  const { random } = casting
  const start = random() * Math.PI * 2
  const reach = 0.42 + size * 0.09
  const rank = casting.nextRank()
  const actors = Array.from({ length: size }, () => casting.enlist(rank, { age: random() < 0.22 ? 'elder' : 'adult' }))
  return actors.map((actor, index): Act => {
    const angle = start + (index / size) * Math.PI * 2
    actor.figure.placeAt(x + Math.sin(angle) * reach, y, z + Math.cos(angle) * reach, angle + Math.PI)
    return {
      update(mood) {
        const { figure, seed } = actor
        figure.isWanted = shouldAppear(actor, mood, isRainy(mood) ? 0.55 : 0.95 + mood.nightShare * 0.2)
        rest(figure, mood.elapsed, seed)
        const speaker = Math.floor(mood.elapsed / 4.6 + actors[0].seed) % size
        if (speaker === index) {
          const audience = actors[(index + 1 + (Math.floor(mood.elapsed / 2.1) % Math.max(1, size - 1))) % size].figure
          lookTowards(figure, audience.x, audience.z)
          talk(figure, mood.elapsed, seed)
        } else {
          lookTowards(figure, actors[speaker].figure.x, actors[speaker].figure.z)
          listen(figure, mood.elapsed, seed)
        }
        if (isRainy(mood) && figure.hasUmbrella) figure.raiseUmbrella()
        else figure.lowerUmbrella()
      },
    }
  })
}
