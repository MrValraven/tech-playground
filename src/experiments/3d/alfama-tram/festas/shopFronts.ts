import { CylinderGeometry, Vector3 } from 'three'
import type { Matrix4 } from 'three'
import { layOutFacade } from '../facade'
import { block, latheProfile } from '../geometryKit'
import { housePlan } from '../housePlan'
import type { PlacedHouse, RowName } from '../housePlan'
import { pickFrom, randomBetween } from '../random'
import { standChalkboard } from './cafe'
import { STRIPES, hangBulb, standAt, stretchCanopy } from './canopies'
import type { Dressing } from './dressing'
import type { SignName } from './signAtlas'
import { BOUQUETS, crateAt, fillFlowerBucket, fillWithGreens, fillWithProduce, potBasil } from './stalls'
import { bentTube, rod } from './workshop'

const DOOR_STEP = 0.14
const AWNING_REACH = 0.98
const SHOP_ROWS: Partial<Record<RowName, { every: number; hasRoomOutside: boolean }>> = {
  riverside: { every: 2, hasRoomOutside: true },
  tramStreet: { every: 2, hasRoomOutside: false },
  lowerLane: { every: 2, hasRoomOutside: true },
}

type GoodsStand = (dressing: Dressing, frame: Matrix4) => void

function setBench({ addSturdy }: Dressing, frame: Matrix4, height: number, color: string) {
  addSturdy(frame, 'wood', color, [
    block(1.16, 0.035, 0.4, 0, height, 0),
    ...[-0.5, 0.5].flatMap(x => [-0.15, 0.15].map(z => block(0.045, height, 0.045, x, height / 2, z))),
  ])
}

const showFlowers: GoodsStand = (dressing, frame) => {
  for (const [index, x] of [-0.45, -0.15, 0.15, 0.45].entries()) fillFlowerBucket(dressing, standAt(frame, x, 0, 0), BOUQUETS[index], 1.05)
}

const showProduce: GoodsStand = (dressing, frame) => {
  setBench(dressing, frame, 0.55, '#a87343')
  const crates = [-0.28, 0.28].map(x => standAt(frame, x, 0.57, 0))
  crates.forEach(crate => crateAt(dressing, crate))
  fillWithProduce(dressing, crates[0], pickFrom(dressing.random, ['oranges', 'lemons', 'peaches']))
  fillWithProduce(dressing, crates[1], pickFrom(dressing.random, ['tomatoes', 'apples', 'limes']))
  const lowCrate = standAt(frame, 0, 0.02, 0.02)
  crateAt(dressing, lowCrate)
  fillWithGreens(dressing, lowCrate, ['#6fa04c', '#a3cf5a'], 0.95)
}

const showBread: GoodsStand = (dressing, frame) => {
  const { addFine, place, random } = dressing
  setBench(dressing, frame, 0.72, '#8a5a34')
  for (const x of [-0.3, 0.3]) {
    addFine(standAt(frame, x, 0.735, 0), 'wood', '#c2935a', latheProfile([[0.001, 0.01], [0.16, 0.01], [0.21, 0.1], [0.218, 0.11], [0.205, 0.11]], 16))
    for (let loaf = 0; loaf < 9; loaf++) {
      const isTop = loaf > 5
      const angle = loaf * 2.39996
      const reach = isTop ? 0.045 : 0.11
      place('loaf', standAt(frame, x + Math.cos(angle) * reach, isTop ? 0.9 : 0.83, Math.sin(angle) * reach, angle), pickFrom(random, ['#ffffff', '#efd6b4']))
    }
  }
}

const showBooks: GoodsStand = (dressing, frame) => {
  const { addFine, random } = dressing
  setBench(dressing, frame, 0.7, '#6b4426')
  const covers = ['#8c2f2a', '#2f5d50', '#2c4f7a', '#d9a441', '#e9dcc0', '#5a3560']
  let cursor = -0.52
  while (cursor < 0.5) {
    const thickness = randomBetween(random, 0.022, 0.045)
    const height = randomBetween(random, 0.17, 0.24)
    addFine(frame, 'crust', pickFrom(random, covers), block(thickness - 0.003, height, 0.15, cursor + thickness / 2, 0.72 + height / 2, -0.06))
    cursor += thickness
  }
  for (const [index, x] of [-0.34, 0, 0.33].entries()) {
    for (let layer = 0; layer < 3 + index; layer++) {
      addFine(standAt(frame, x, 0.735 + layer * 0.03, 0.11, randomBetween(random, -0.2, 0.2)), 'crust', pickFrom(random, covers), block(0.2, 0.026, 0.14))
    }
  }
}

const showMenu =
  (menu: SignName): GoodsStand =>
  (dressing, frame) => {
    const { addSturdy, place } = dressing
    standChalkboard(dressing, standAt(frame, -0.34, 0, -0.02), menu)
    addSturdy(standAt(frame, 0.32, 0, 0), 'wood', '#9a6535', latheProfile([[0.001, 0], [0.17, 0], [0.215, 0.18], [0.225, 0.36], [0.215, 0.54], [0.17, 0.72], [0.001, 0.72]], 16))
    addSturdy(standAt(frame, 0.32, 0, 0), 'iron', '#33383a', [0.12, 0.27, 0.45, 0.6].map(height => new CylinderGeometry(0.222, 0.222, 0.03, 16, 1, true).translate(0, height, 0)))
    place('bottle', standAt(frame, 0.26, 0.72, 0.02), '#8f1f2c')
    place('tumbler', standAt(frame, 0.38, 0.72, 0.06))
    place('tumbler', standAt(frame, 0.4, 0.72, -0.07))
  }

const showBasil: GoodsStand = (dressing, frame) => {
  setBench(dressing, frame, 0.5, '#2f6b52')
  for (let pot = 0; pot < 4; pot++) potBasil(dressing, standAt(frame, -0.42 + pot * 0.28, 0.52, 0), pot, 1.05)
}

const trades: { sign: SignName; showGoods: GoodsStand }[] = [
  { sign: 'mercearia', showGoods: showProduce },
  { sign: 'tasca', showGoods: showMenu('menuLunch') },
  { sign: 'padaria', showGoods: showBread },
  { sign: 'flores', showGoods: showFlowers },
  { sign: 'livraria', showGoods: showBooks },
  { sign: 'petiscos', showGoods: showMenu('menuSnacks') },
  { sign: 'ginjinha', showGoods: showMenu('menuCoffee') },
  { sign: 'manjericos', showGoods: showBasil },
  { sign: 'esplanada', showGoods: showMenu('menuCoffee') },
  { sign: 'fado', showGoods: showMenu('menuLunch') },
]

function hangBladeSign({ addSturdy, addSign }: Dressing, frame: Matrix4, sign: SignName) {
  addSturdy(frame, 'iron', '#20262a', [
    rod([0, 0, 0.02], [0, 0, 1.02], 0.013, 6),
    bentTube([[0, -0.36, 0.03], [0, -0.25, 0.1], [0, -0.06, 0.16], [0, 0, 0.3]], 0.009, 10, 5),
    rod([0, 0, 0.2], [0, -0.06, 0.2], 0.005, 4),
    rod([0, 0, 0.94], [0, -0.06, 0.94], 0.005, 4),
  ])
  const board = standAt(frame, 0, -0.18, 0.56, Math.PI / 2)
  addSturdy(board, 'paintedWood', '#3b2a20', block(0.96, 0.27, 0.03))
  addSign(sign, 0.92, 0.23, standAt(board, 0, 0, 0.0165))
  addSign(sign, 0.92, 0.23, standAt(board, 0, 0, -0.0165, Math.PI))
}

function stretchShopAwning(dressing: Dressing, frame: Matrix4, width: number, index: number) {
  const { addSturdy } = dressing
  stretchCanopy(dressing, frame, {
    width,
    back: 0.08,
    front: AWNING_REACH,
    backHeight: 2.94,
    frontHeight: 2.52,
    stripes: STRIPES[index % STRIPES.length],
    stripeCount: Math.max(6, Math.round(width / 0.26 / 2) * 2),
  })
  addSturdy(frame, 'iron', '#2a2f31', [
    rod([-width / 2, 2.505, AWNING_REACH - 0.01], [width / 2, 2.505, AWNING_REACH - 0.01], 0.013, 6),
    ...[-1, 1].map(side => rod([(side * width) / 2, 2.3, 0.05], [(side * width) / 2, 2.505, AWNING_REACH - 0.02], 0.011, 5)),
  ])
}

function openShop(dressing: Dressing, { frame, design }: PlacedHouse, index: number, hasRoomOutside: boolean) {
  const { sign, showGoods } = trades[index % trades.length]
  const { doorX, bayWidth, windows } = layOutFacade(design)
  const awningWidth = Math.min(1.75, bayWidth - 0.08)
  const shopWindows = windows.filter(({ y }) => y < 2)
  const awningSpots = [doorX, ...(hasRoomOutside ? shopWindows.map(({ x }) => x) : [])]
  awningSpots.forEach(x => {
    stretchShopAwning(dressing, standAt(frame, x, 0, 0), awningWidth, index)
    hangBulb(dressing, standAt(frame, x, 2.31, 0.45), 0.048, 1.25)
  })
  if (hasRoomOutside) {
    dressing.addPool(new Vector3(doorX, 0.03 - DOOR_STEP, 0.7).applyMatrix4(frame), 2)
    shopWindows.slice(0, 2).forEach(({ x }, spot) => {
      if (spot === 0) showGoods(dressing, standAt(frame, x, -DOOR_STEP, 0.36))
      else fillFlowerBucket(dressing, standAt(frame, x, -DOOR_STEP, 0.34), BOUQUETS[index % BOUQUETS.length], 1.15)
    })
  }
  const signSide = doorX > 0 ? 1 : -1
  const signX = signSide * (design.width / 2 - 0.2)
  hangBladeSign(dressing, standAt(frame, signX, 3.02, 0.05), sign)
}

function hasRoomForAwning({ design }: PlacedHouse) {
  const isLaundryInTheWay = design.hasLaundry && design.floors.length < 2
  return layOutFacade(design).bayWidth >= 1.5 && !design.hasLantern && !isLaundryInTheWay
}

export function openShops(dressing: Dressing) {
  const shops = new Set<PlacedHouse>()
  const seenInRow = new Map<RowName, number>()
  for (const house of housePlan) {
    const shopRow = SHOP_ROWS[house.row]
    if (!shopRow || !hasRoomForAwning(house)) continue
    const position = seenInRow.get(house.row) ?? 0
    seenInRow.set(house.row, position + 1)
    if (position % shopRow.every !== 0) continue
    openShop(dressing, house, shops.size, shopRow.hasRoomOutside)
    shops.add(house)
  }
  return shops
}
