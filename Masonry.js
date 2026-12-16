// MaxRects + Skyline 하이브리드 패커

class ImageItem {
  constructor(id, width, height, minWidth = 0) {
    this.id = String(id);
    this.width = width;
    this.height = height;
    this.minWidth = minWidth;
  }
}

class Rect {
  constructor(x, y, width, height) {
    this.x = x;
    this.y = y;
    this.width = width;
    this.height = height;
  }

  get right() {
    return this.x + this.width;
  }

  get bottom() {
    return this.y + this.height;
  }

  get area() {
    return this.width * this.height;
  }
}

class SkySegment {
  constructor(x, width, y) {
    this.x = x;
    this.width = width;
    this.y = y;
  }

  get right() {
    return this.x + this.width;
  }
}

class MaxRectsSkylinePacker {
  constructor(binWidth, binHeight = null, gap = 0) {
    if (binWidth <= 0) {
      throw new Error("binWidth는 0보다 커야 합니다.");
    }
    this.binWidth = binWidth;
    this.binHeight = binHeight;
    this.gap = gap;
    this.skyline = [new SkySegment(0, binWidth, 0)];
    this.placed = [];
    this.freeRects = [];
    this.groupsByItem = new Map();
    this.sizeGroups = [];
    this.shrinkThreshold = 0.85;
  }

  fitsBinHeight(y, h) {
    if (this.binHeight === null || this.binHeight === undefined) {
      return true;
    }
    return y + h <= this.binHeight;
  }

  findSkylinePosition(w, h) {
    if (w > this.binWidth) return null;

    let bestX = null;
    let bestY = null;

    for (let i = 0; i < this.skyline.length; i++) {
      const seg = this.skyline[i];
      if (seg.x + w > this.binWidth) break;

      let maxY = seg.y;
      let coveredWidth = 0;

      for (let j = i; j < this.skyline.length; j++) {
        const cur = this.skyline[j];
        const overlapStart = Math.max(seg.x, cur.x);
        const overlapEnd = Math.min(seg.x + w, cur.right);

        if (overlapEnd > overlapStart) {
          if (cur.y > maxY) maxY = cur.y;
          coveredWidth += overlapEnd - overlapStart;
        }

        if (coveredWidth >= w) break;
      }

      if (!this.fitsBinHeight(maxY, h)) continue;

      if (
        bestY === null ||
        maxY < bestY ||
        (maxY === bestY && (bestX === null || seg.x < bestX))
      ) {
        bestY = maxY;
        bestX = seg.x;
      }
    }

    return bestX === null || bestY === null ? null : { x: bestX, y: bestY };
  }

  addSkylineSegment(x, y, w, h) {
    const newBottom = y + h;
    const nextSkyline = [];

    for (const seg of this.skyline) {
      if (seg.right <= x || seg.x >= x + w) {
        nextSkyline.push(seg);
        continue;
      }

      if (seg.x < x) {
        nextSkyline.push(new SkySegment(seg.x, x - seg.x, seg.y));
      }

      const ovStart = Math.max(seg.x, x);
      const ovEnd = Math.min(seg.right, x + w);
      const ovW = ovEnd - ovStart;

      if (seg.y > newBottom) {
        this.registerFreeRect(
          new Rect(ovStart, newBottom, ovW, seg.y - newBottom)
        );
      }

      nextSkyline.push(new SkySegment(ovStart, ovW, newBottom));

      if (seg.right > x + w) {
        nextSkyline.push(new SkySegment(x + w, seg.right - (x + w), seg.y));
      }
    }

    this.skyline = this.mergeSkyline(nextSkyline);
  }

  mergeSkyline(segments) {
    if (segments.length === 0) return [];
    const sorted = [...segments].sort((a, b) => a.x - b.x);
    const merged = [sorted[0]];

    for (let i = 1; i < sorted.length; i++) {
      const cur = sorted[i];
      const prev = merged[merged.length - 1];
      if (prev.right === cur.x && prev.y === cur.y) {
        prev.width += cur.width;
      } else {
        merged.push(cur);
      }
    }

    return merged;
  }

  registerFreeRect(rect) {
    if (rect.width <= 0 || rect.height <= 0) return;

    for (const existing of this.freeRects) {
      if (existing.y === rect.y && existing.height === rect.height) {
        if (existing.right === rect.x) {
          existing.width += rect.width;
          return;
        }
        if (rect.right === existing.x) {
          existing.x = rect.x;
          existing.width += rect.width;
          return;
        }
      }
    }

    this.freeRects.push(rect);
  }

  pruneAndSplitFreeRects(placedRect) {
    const updated = [];

    for (const fr of this.freeRects) {
      if (!this.intersects(fr, placedRect)) {
        updated.push(fr);
        continue;
      }

      if (placedRect.y > fr.y) {
        updated.push(new Rect(fr.x, fr.y, fr.width, placedRect.y - fr.y));
      }
      if (placedRect.bottom < fr.bottom) {
        updated.push(
          new Rect(fr.x, placedRect.bottom, fr.width, fr.bottom - placedRect.bottom)
        );
      }
      if (placedRect.x > fr.x) {
        updated.push(new Rect(fr.x, fr.y, placedRect.x - fr.x, fr.height));
      }
      if (placedRect.right < fr.right) {
        updated.push(
          new Rect(placedRect.right, fr.y, fr.right - placedRect.right, fr.height)
        );
      }
    }

    this.freeRects = this.removeContainedRects(updated);
  }

  intersects(a, b) {
    return !(
      a.right <= b.x ||
      b.right <= a.x ||
      a.bottom <= b.y ||
      b.bottom <= a.y
    );
  }

  contains(outer, inner) {
    return (
      outer.x <= inner.x &&
      outer.y <= inner.y &&
      outer.right >= inner.right &&
      outer.bottom >= inner.bottom
    );
  }

  removeContainedRects(rects) {
    const valid = rects.filter((r) => r.width > 0 && r.height > 0);
    const result = [];

    for (let i = 0; i < valid.length; i++) {
      let isContained = false;
      for (let j = 0; j < valid.length; j++) {
        if (i !== j && this.contains(valid[j], valid[i])) {
          isContained = true;
          break;
        }
      }
      if (!isContained) {
        result.push(valid[i]);
      }
    }

    return result;
  }

  getScaledGroupDimensions(group, scale) {
    const baseWidth = group.baseWidth - this.gap;
    const baseHeight = group.baseHeight - this.gap;
    const width = Math.floor(baseWidth * scale) + this.gap;
    const height = Math.floor(baseHeight * scale) + this.gap;
    if (width - this.gap < group.minWidth) return null;
    const actualScale = Math.min(
      (width - this.gap) / baseWidth,
      (height - this.gap) / baseHeight
    );

    if (actualScale < this.shrinkThreshold) return null;
    return { width, height, scale: actualScale };
  }

  applyGroupScale(group, scale) {
    const dimensions = this.getScaledGroupDimensions(group, scale);
    if (!dimensions || dimensions.scale >= group.scale) return false;

    group.scale = dimensions.scale;
    group.items.forEach(item => {
      item.width = dimensions.width;
      item.height = dimensions.height;
    });
    this.placed.forEach(({ item, rect }) => {
      if (this.groupsByItem.get(item) === group) {
        rect.width = item.width;
        rect.height = item.height;
      }
    });
    return true;
  }

  prepareSizeGroups(items) {
    const groupsBySize = new Map();
    this.groupsByItem.clear();
    this.sizeGroups = [];

    items.forEach(item => {
      const key = `${item.width}x${item.height}`;
      let group = groupsBySize.get(key);
      if (!group) {
        group = {
          baseWidth: item.width,
          baseHeight: item.height,
          minWidth: item.minWidth,
          scale: 1,
          items: []
        };
        groupsBySize.set(key, group);
        this.sizeGroups.push(group);
      }
      group.minWidth = Math.max(group.minWidth, item.minWidth);
      group.items.push(item);
      this.groupsByItem.set(item, group);
    });
  }

  fitRepeatedGroupsToBin() {
    this.sizeGroups.forEach(group => {
      const contentWidth = group.baseWidth - this.gap;
      if (contentWidth <= 0 || group.items.length < 2) return;

      const currentCapacity = Math.floor(this.binWidth / group.baseWidth);
      const maxCapacity = Math.min(
        group.items.length,
        Math.floor(this.binWidth / (contentWidth * this.shrinkThreshold + this.gap))
      );
      if (maxCapacity <= currentCapacity) return;

      let targetScale = group.scale;
      for (let count = currentCapacity + 1; count <= maxCapacity; count++) {
        const targetFootprintWidth = Math.floor(this.binWidth / count);
        const scale = (targetFootprintWidth - this.gap) / contentWidth;
        const dimensions = this.getScaledGroupDimensions(group, scale);
        if (
          dimensions &&
          dimensions.scale < group.scale &&
          dimensions.width * count <= this.binWidth
        ) {
          targetScale = dimensions.scale;
        }
      }

      if (targetScale < group.scale) {
        this.applyGroupScale(group, targetScale);
      }
    });
  }

  findGroupShrinkPosition(item, currentPosition) {
    const group = this.groupsByItem.get(item);
    if (
      !group ||
      group.scale <= this.shrinkThreshold ||
      (currentPosition && currentPosition.y === 0)
    ) {
      return null;
    }

    const candidateScales = new Set();
    for (let start = 0; start < this.skyline.length; start++) {
      for (let end = start; end < this.skyline.length; end++) {
        const availableWidth =
          this.skyline[end].right - this.skyline[start].x;
        const scale =
          (availableWidth - this.gap) / (group.baseWidth - this.gap);
        if (scale >= this.shrinkThreshold && scale < group.scale) {
          candidateScales.add(scale);
        }
      }
    }

    for (let step = 1; step <= 30; step++) {
      const scale = Math.max(this.shrinkThreshold, group.scale - step * 0.005);
      if (scale < group.scale) candidateScales.add(scale);
    }

    const sortedScales = [...candidateScales].sort((a, b) => b - a);
    for (const scale of sortedScales) {
      const dimensions = this.getScaledGroupDimensions(group, scale);
      if (!dimensions || dimensions.scale >= group.scale) continue;
      const position = this.findSkylinePosition(
        dimensions.width,
        dimensions.height
      );
      if (
        position &&
        (!currentPosition || position.y < currentPosition.y)
      ) {
        return { scale: dimensions.scale, position };
      }
    }
    return null;
  }

  rebuildPlacedLayout() {
    const previousPlacements = this.placed;
    this.placed = [];
    this.freeRects = [];
    this.skyline = [new SkySegment(0, this.binWidth, 0)];

    previousPlacements.forEach(({ item, stage }) => {
      const position = this.findSkylinePosition(item.width, item.height);
      if (!position) return;
      const rect = new Rect(position.x, position.y, item.width, item.height);
      this.addSkylineSegment(rect.x, rect.y, rect.width, rect.height);
      this.pruneAndSplitFreeRects(rect);
      this.placed.push({ item, rect, stage });
    });
  }

  placeOnSkyline(item, stage) {
    let pos = this.findSkylinePosition(item.width, item.height);
    const shrinkPosition = this.findGroupShrinkPosition(item, pos);
    if (shrinkPosition) {
      const group = this.groupsByItem.get(item);
      this.applyGroupScale(group, shrinkPosition.scale);
      this.rebuildPlacedLayout();
      pos = this.findSkylinePosition(item.width, item.height);
    }
    if (!pos) return false;

    const rect = new Rect(pos.x, pos.y, item.width, item.height);
    this.addSkylineSegment(rect.x, rect.y, rect.width, rect.height);
    this.pruneAndSplitFreeRects(rect);
    this.placed.push({ item, rect, stage });
    return true;
  }

  fillGapsFromPool(pool, stage) {
    while (this.freeRects.length > 0 && pool.length > 0) {
      let bestChoice = null;
      let bestScore = null;

      for (let idx = 0; idx < pool.length; idx++) {
        const item = pool[idx];
        const group = this.groupsByItem.get(item);

        for (const fr of this.freeRects) {
          let scale = group.scale;
          let width = item.width;
          let height = item.height;

          if (width > fr.width || height > fr.height) {
            scale = Math.min(
              group.scale,
              (fr.width - this.gap) / (group.baseWidth - this.gap),
              (fr.height - this.gap) / (group.baseHeight - this.gap)
            );
            const dimensions = this.getScaledGroupDimensions(group, scale);
            if (!dimensions) continue;
            width = dimensions.width;
            height = dimensions.height;
          }

          if (width <= fr.width && height <= fr.height) {
            const wasteArea = fr.area - width * height;
            const leftoverW = fr.width - width;
            const leftoverH = fr.height - height;
            const shortSide = Math.min(leftoverW, leftoverH);

            const score = [
              group.items.length === 1 ? 0 : 1,
              scale < group.scale ? 1 : 0,
              wasteArea,
              shortSide,
              idx
            ];
            let isBetter = bestScore === null;
            for (let scoreIndex = 0; !isBetter && scoreIndex < score.length; scoreIndex++) {
              if (score[scoreIndex] === bestScore[scoreIndex]) continue;
              isBetter = score[scoreIndex] < bestScore[scoreIndex];
              break;
            }
            if (isBetter) {
              bestScore = score;
              bestChoice = {
                poolIndex: idx,
                group,
                scale,
                freeRect: fr
              };
            }
          }
        }
      }

      if (!bestChoice) break;

      const [chosenItem] = pool.splice(bestChoice.poolIndex, 1);
      if (bestChoice.scale < bestChoice.group.scale) {
        this.applyGroupScale(bestChoice.group, bestChoice.scale);
      }
      const targetRect = new Rect(
        bestChoice.freeRect.x,
        bestChoice.freeRect.y,
        chosenItem.width,
        chosenItem.height
      );
      this.pruneAndSplitFreeRects(targetRect);
      this.placed.push({
        item: chosenItem,
        rect: targetRect,
        stage,
      });
    }
  }

  removeFromRemaining(remaining, targetItem) {
    const idx = remaining.indexOf(targetItem);
    if (idx !== -1) {
      remaining.splice(idx, 1);
    }
  }

  /**
   * 현재 remaining에서 (width, height) 개수가 가장 많은 그룹을 찾습니다.
   * minCount 이상인 그룹만 "다수 그룹"으로 인정합니다.
   */
  findTopSizeGroup(remaining, minCount = 2) {
    const groups = new Map();

    for (const item of remaining) {
      const key = `${item.width}x${item.height}`;
      if (!groups.has(key)) {
        groups.set(key, {
          width: item.width,
          height: item.height,
          items: [],
        });
      }
      groups.get(key).items.push(item);
    }

    let bestGroup = null;
    for (const group of groups.values()) {
      if (group.items.length < minCount) continue;
      if (
        !bestGroup ||
        group.items.length > bestGroup.items.length
      ) {
        bestGroup = group;
      }
    }

    return bestGroup;
  }

  placeSameHeight(remaining, heights, stage) {
    if (!heights || heights.size === 0) return;
    const candidates = remaining.filter((it) => heights.has(it.height));
    for (const item of candidates) {
      if (this.placeOnSkyline(item, stage)) {
        this.removeFromRemaining(remaining, item);
      }
    }
  }

  pack(items, { minGroupCount = 2, shrinkThreshold = 0.85 } = {}) {
    this.shrinkThreshold = Number.isFinite(shrinkThreshold)
      ? Math.max(0, Math.min(1, shrinkThreshold))
      : 0.85;
    this.prepareSizeGroups(items);
    this.fitRepeatedGroupsToBin();

    const remaining = [...items];
    let cycle = 0;

    // 순환 루프: 남은 이미지에서 가장 많은 동일 크기 그룹 배치 -> 같은 높이 이미지 배치
    while (remaining.length > 0) {
      const topGroup = this.findTopSizeGroup(remaining, minGroupCount);
      if (!topGroup) break;

      cycle += 1;
      const placedHeights = new Set();

      for (const item of topGroup.items) {
        if (!remaining.includes(item)) continue;
        if (this.placeOnSkyline(item, `cycle_${cycle}_top_group`)) {
          this.removeFromRemaining(remaining, item);
          placedHeights.add(item.height);
          if (this.freeRects.length > 0 && remaining.length > 0) {
            this.fillGapsFromPool(
              remaining,
              `cycle_${cycle}_gap_fill_maxrects`
            );
          }
        }
      }

      this.placeSameHeight(
        remaining,
        placedHeights,
        `cycle_${cycle}_same_height`
      );
      if (this.freeRects.length > 0 && remaining.length > 0) {
        this.fillGapsFromPool(
          remaining,
          `cycle_${cycle}_gap_fill_maxrects`
        );
      }
    }

    // 남은 이미지는 입력 순서 우선 배치 + MaxRects 빈 공간 채우기
    const unplacedPool = [];

    while (remaining.length > 0) {
      if (this.freeRects.length > 0) {
        this.fillGapsFromPool(remaining, "final_gap_fill_maxrects");
      }
      if (remaining.length === 0) break;

      const item = remaining.shift();
      if (this.freeRects.length > 0 && unplacedPool.length > 0) {
        this.fillGapsFromPool(unplacedPool, "final_gap_fill_maxrects");
      }

      if (this.placeOnSkyline(item, "final_original_order_skyline")) {
        if (this.freeRects.length > 0 && unplacedPool.length > 0) {
          this.fillGapsFromPool(unplacedPool, "final_gap_fill_maxrects");
        }
      } else {
        unplacedPool.push(item);
      }
    }

    if (this.freeRects.length > 0 && unplacedPool.length > 0) {
      this.fillGapsFromPool(unplacedPool, "final_gap_fill_maxrects");
    }

    return this.placed;
  }
}

/**
// --- 실행 예시 ---
const rawImages = [
  ["1", 4, 4],
  ["2", 6, 2],
  ["3", 4, 4],
  ["4", 4, 4],
  ["5", 2, 2],
  ["6", 6, 2],
  ["7", 5, 3],
  ["8", 4, 4],
  ["9", 3, 2],
];

const items = rawImages.map(
  ([id, w, h]) => new ImageItem(id, w, h)
);

const packer = new MaxRectsSkylinePacker(14, 12);
const result = packer.pack(items, { minGroupCount: 2 });

for (const p of result) {
  console.log(
    `[${p.stage}] id=${p.item.id} pos=(${p.rect.x}, ${p.rect.y}) size=${p.rect.width}x${p.rect.height}`
  );
}
*/

/**
 * Skyline Masonry Layout Manager
 */


class SkylineLayout {
    constructor(containerWidth, gap, minWidthPercent = 0.8, heightTolerance = 30, minWidth = 0) {
        this.containerWidth = containerWidth;
        this.gap = gap;
        this.minWidthPercent = minWidthPercent;
        this.heightTolerance = heightTolerance;
        this.minWidth = minWidth;
        this.rows = new Map();
        this.placedItems = [];
        // 초기 상태: x=0부터 전체 너비만큼 빈 공간(y=0)이 있음
        this.skyline = [{ x: 0, y: 0, w: containerWidth }];
    }

    placeItem(item) {        
        let bestY = Infinity;
        let targetIdx = -1;
        let finalX = 0;
        let finalW = item.w;
        let finalH = item.h;
        let fillingGap = false;

        // 1. 최적의 위치 찾기 (가장 낮은 Y를 가진 구간 탐색)
        for (let i = 0; i < this.skyline.length; i++) {
            let seg = this.skyline[i];
            let effectiveGap = (seg.x === 0) ? 0 : this.gap;

            // 현재 세그먼트부터 오른쪽으로 가용 너비 계산
            // (연속된 세그먼트들을 합쳐서 공간이 나오는지 확인해야 합니다)
            let combinedW = 0;
            let currentMaxY = 0;

            for (let j = i; j < this.skyline.length; j++) {
                let nextSeg = this.skyline[j];
                combinedW = (nextSeg.x + nextSeg.w) - seg.x;
                currentMaxY = Math.max(currentMaxY, nextSeg.y);

                let realAvailableW = combinedW - effectiveGap;

                const candidateX = seg.x + effectiveGap;
                const skylineAvailableW = Math.min(item.w, realAvailableW);
                const safeAvailableW = this.getSafeWidthAt(
                    candidateX,
                    currentMaxY,
                    item.h,
                    skylineAvailableW
                );
                const candidateW = Math.floor(safeAvailableW / 2) * 2;
                const canCrop =
                    candidateW < item.w &&
                    candidateW + this.gap >= item.w * this.minWidthPercent &&
                    candidateW >= this.minWidth;

                if (realAvailableW >= item.w || canCrop) {
                    const widthsToTry = [];
                    if (realAvailableW >= item.w) widthsToTry.push(item.w);
                    if (canCrop) widthsToTry.push(candidateW);

                    for (const width of widthsToTry) {
                        const candidateY =
                            this.findSafeYAt(candidateX, currentMaxY, width, item.h);
                        if (candidateY < bestY) {
                            bestY = candidateY;
                            finalX = candidateX;
                            finalW = width;
                            targetIdx = i;
                        }
                    }
                    if (realAvailableW >= item.w) break;
                }
            }
        }

        const gapPosition = this.findBestGap(item);
        if (gapPosition && (gapPosition.y <= bestY || gapPosition.isStacked)) {
            bestY = gapPosition.y;
            finalX = gapPosition.x;
            finalW = gapPosition.w;
            targetIdx = 0;
            fillingGap = true;
        }

        if (targetIdx !== -1) {
            if (!fillingGap && this.finalizeRowsBefore(bestY)) {
                return this.placeItem(item);
            }

            // DOM 반영
            finalW = Math.round(finalW / 2) * 2;
            finalH = Math.round(finalH / 2) * 2;
            item.w = finalW;
            item.element.style.position = 'absolute';
            item.element.style.width = `${finalW}px`;
            item.element.style.height = `${finalH}px`;
            item.element.style.left = `${finalX}px`;
            item.element.style.top = `${bestY}px`;

            // 스카이라인 상태 갱신
            this.updateSkyline(finalX, bestY, finalW, finalH);
            this.placedItems.push({
                x: finalX,
                y: bestY,
                w: finalW,
                h: finalH
            });
            const row = this.rows.get(bestY) || { items: [], finalized: false };
            row.items.push({ x: finalX, w: finalW, h: finalH, fillingGap });
            this.rows.set(bestY, row);
            return { x: finalX, y: bestY, w: finalW };
        }
        return null;
    }

    findBestGap(item) {
        const tallItems = this.placedItems.filter(placed => placed.h > item.h);
        let bestPosition = null;

        tallItems.forEach(anchor => {
            const xCandidates = [
                anchor.x - item.w - this.gap,
                anchor.x + anchor.w + this.gap
            ];
            const anchorBottom = anchor.y + anchor.h;

            xCandidates.forEach(x => {
                if (x < 0 || x >= this.containerWidth) return;

                let y = anchor.y;
                let attempts = 0;

                while (y + item.h <= anchorBottom && attempts <= this.placedItems.length) {
                    attempts++;
                    const availableW = Math.min(item.w, this.containerWidth - x);
                    const safeW = Math.floor(
                        this.getSafeWidthAt(x, y, item.h, availableW) / 2
                    ) * 2;
                    const canCrop =
                        safeW < item.w &&
                        safeW + this.gap >= item.w * this.minWidthPercent &&
                        safeW >= this.minWidth;
                    if (availableW < item.w && !canCrop) break;

                    const candidateW = canCrop ? safeW : item.w;
                    const blockers = this.placedItems.filter(placed =>
                        !this.hasGapFrom(x, y, candidateW, item.h, placed)
                    );

                    if (!blockers.length) {
                        const isStacked = this.placedItems.some(placed =>
                            placed.x === x &&
                            Math.abs(placed.w - candidateW) <= this.gap &&
                            y === placed.y + placed.h + this.gap
                        );

                        if (
                            !bestPosition ||
                            (isStacked && !bestPosition.isStacked) ||
                            (isStacked === bestPosition.isStacked &&
                                (y < bestPosition.y ||
                                    (y === bestPosition.y && x < bestPosition.x)))
                        ) {
                            bestPosition = { x, y, w: candidateW, isStacked };
                        }
                        break;
                    }

                    const nextY = Math.max(
                        ...blockers.map(placed => placed.y + placed.h + this.gap)
                    );
                    if (nextY <= y) break;
                    y = nextY;
                }
            })
        });

        return bestPosition;
    }

    hasGapFrom(x, y, w, h, placed) {
        return x + w + this.gap <= placed.x ||
            x >= placed.x + placed.w + this.gap ||
            y + h + this.gap <= placed.y ||
            y >= placed.y + placed.h + this.gap;
    }

    getSafeWidthAt(x, y, h, maxWidth) {
        let safeWidth = maxWidth;

        for (const placed of this.placedItems) {
            const verticallySeparated =
                y + h + this.gap <= placed.y ||
                y >= placed.y + placed.h + this.gap;
            if (verticallySeparated) continue;

            if (placed.x >= x) {
                safeWidth = Math.min(
                    safeWidth,
                    placed.x - this.gap - x
                );
            } else if (placed.x + placed.w + this.gap > x) {
                return 0;
            }
        }

        return Math.max(0, safeWidth);
    }

    findSafeYAt(x, y, w, h) {
        for (let attempts = 0; attempts <= this.placedItems.length; attempts++) {
            const blockers = this.placedItems.filter(placed =>
                !this.hasGapFrom(x, y, w, h, placed)
            );
            if (!blockers.length) return y;

            const nextY = Math.max(
                ...blockers.map(placed => placed.y + placed.h + this.gap)
            );
            if (nextY <= y) break;
            y = nextY;
        }

        return Infinity;
    }

    finalizeRowsBefore(y) {
        let changed = false;

        for (const [rowY, row] of this.rows) {
            if (row.finalized || rowY >= y) continue;

            const rowItems = row.items.filter(item => !item.fillingGap);
            if (!rowItems.length) continue;

            row.finalized = true;
            const heights = rowItems.map(item => item.h);
            const minHeight = Math.min(...heights);
            const maxHeight = Math.max(...heights);
            if (maxHeight - minHeight > this.heightTolerance) continue;

            const rowBottom = rowY + maxHeight + this.gap;
            row.items.forEach(item => {
                this.raiseSkylineRange(item.x, item.w, rowBottom);
            });
            changed = true;
        }

        return changed;
    }

    raiseSkylineRange(x, w, y) {
        const rangeEnd = x + w;
        const segments = [];

        this.skyline.forEach(segment => {
            const segmentEnd = segment.x + segment.w;
            const overlapStart = Math.max(segment.x, x);
            const overlapEnd = Math.min(segmentEnd, rangeEnd);

            if (overlapStart >= overlapEnd) {
                segments.push(segment);
                return;
            }

            if (segment.x < overlapStart) {
                segments.push({
                    x: segment.x,
                    y: segment.y,
                    w: overlapStart - segment.x
                });
            }
            segments.push({
                x: overlapStart,
                y: Math.max(segment.y, y),
                w: overlapEnd - overlapStart
            });
            if (overlapEnd < segmentEnd) {
                segments.push({
                    x: overlapEnd,
                    y: segment.y,
                    w: segmentEnd - overlapEnd
                });
            }
        });

        this.mergeSkyline(segments);
    }

    updateSkyline(x, y, w, h) {
        const newY = y + h + this.gap;
        const newX = x;
        const newW = w;

        // 1. 새로운 구간 삽입 (기존 구간들 사이를 비집고 들어감)
        // 기존의 단순 splice 대신, 영역을 덮어씌우는 로직
        let newSegments = [];

        // 새 구간 시작 전의 기존 구간들 유지
        this.skyline.forEach(s => {
            if (s.x < newX && s.x + s.w > newX) {
                newSegments.push({ x: s.x, y: s.y, w: newX - s.x });
            }
            if (s.x + s.w > newX + newW && s.x < newX + newW) {
                newSegments.push({ x: newX + newW, y: s.y, w: (s.x + s.w) - (newX + newW) });
            }
            if (s.x + s.w <= newX || s.x >= newX + newW) {
                newSegments.push(s);
            }
        });

        newSegments.push({ x: newX, y: newY, w: newW });

        // 2. X축 기준 정렬
        newSegments.sort((a, b) => a.x - b.x);

        this.mergeSkyline(newSegments);
    }

    mergeSkyline(segments) {
        this.skyline = [];
        if (segments.length > 0) {
            let current = segments[0];
            for (let i = 1; i < segments.length; i++) {
                let next = segments[i];
                if (current.y === next.y) {
                    current.w += next.w;
                } else {
                    this.skyline.push(current);
                    current = next;
                }
            }
            this.skyline.push(current);
        }
    }

    getMaxHeight() {
        return this.skyline.length > 0 ? Math.max(...this.skyline.map(s => s.y)) : 0;
    }
}

async function smartImageLoader(wrapper, loaderEl) {
    const imgs = [...wrapper.querySelectorAll("img")];
    const total = imgs.length;
    if (total === 0) return;

    const circle = loaderEl?.querySelector(".progress-circle");
    let loadedCount = 0;

    const updateProgress = () => {
        loadedCount++;
        const percent = Math.round((loadedCount / total) * 100);
        if (circle) {
            circle.style.setProperty("--p", percent);
        }
    };

    await Promise.allSettled(imgs.map(img => new Promise(resolve => {
        let completed = false;
        let timeoutId;
        let srcObserver;

        const handleComplete = (force = false) => {
            if (completed) return;
            if (!force) return;
            completed = true;
            clearTimeout(timeoutId);
            img.removeEventListener("load", handleComplete);
            img.removeEventListener("error", resetTimeout);
            srcObserver.disconnect();
            updateProgress();
            resolve();
        };

        const resetTimeout = () => {
            clearTimeout(timeoutId);
            if(img.dataset.loaded === "true" || img.dataset.loaded === "false"){
                return handleComplete(true);
            }
            timeoutId = setTimeout(() => handleComplete(true), 60000);
        };

        img.addEventListener("load", handleComplete);
        img.addEventListener("error", resetTimeout);
        srcObserver = new MutationObserver(resetTimeout);
        srcObserver.observe(img, {
            attributes: true,
            attributeFilter: ["src", "data-loaded"]
        });

        resetTimeout();

        if (img.complete && img.src !== null && img.naturalWidth > 1) {
            handleComplete();
        }
    })));
}

function updateMasonryImageStatus(wrapper, columnCount = 3, maxHeight = 600, minWidth = 140) {
    const status = document.createElement('div');
    status.className = 'image-masonry-status';
    Object.assign(status.style, {
        position: 'absolute',
        top: '1px',
        left: '1px',
        zIndex: '1',
        padding: '1px 1px',
        borderRadius: '4px',
        background: 'rgba(0, 0, 0, 0.5)',
        color: '#fff',
        fontSize: '10px',
        lineHeight: '1.4',
        pointerEvents: 'none'
    });
    wrapper.style.position = 'relative';

    const items = [...wrapper.querySelectorAll('.image-masonry-item')];
    const failedMasonrys = items.filter(item => {
        const width = Number.parseFloat(item.style.width);
        return !Number.isFinite(width) || width === 0;
    });
    if (failedMasonrys.length) {
        const missingImages = failedMasonrys.some(item => item.querySelector('img')?.naturalWidth > 1 );
        if (missingImages) {
            return optimizeSingleLayout(wrapper, columnCount, maxHeight, minWidth)
        }
    }
    const displayedCount = items.length - failedMasonrys.length;

    status.textContent =
        `${displayedCount} / ${failedMasonrys.length} / ${items.length}`;

    wrapper.appendChild(status);
}


// [핵심] 혼합 노드를 이미지 경계로 쪼개주는 재귀 함수
function splitNodeWithImages(node) {
    if (node.nodeType === Node.TEXT_NODE || node.tagName === "IMG") {
        return [node];
    }

    if (node.nodeType === Node.ELEMENT_NODE && node.querySelector("img")) {
        const result = [];
        let currentClone = node.cloneNode(false); // <strong> 태그 틀만 복사
        const childNodes = [...node.childNodes];

        childNodes.forEach(child => {
            const processedChildren = splitNodeWithImages(child);
            processedChildren.forEach(pChild => {
                if (pChild.tagName === "IMG") {
                    // 이미지를 만났을 때, 이전에 쌓인 텍스트가 '실제 글자'를 가지고 있다면 방출
                    if (currentClone.childNodes.length > 0) {
                        if (currentClone.textContent.trim() !== "") {
                            result.push(currentClone);
                        }
                        currentClone = node.cloneNode(false); // 새 빈 틀 준비
                    }
                    result.push(pChild);
                } else {
                    // 일반 텍스트나 서식은 strong 틀 내부에 계속 축적
                    currentClone.appendChild(pChild);
                }
            });
        });

        // 루프가 끝난 후 남은 실제 텍스트가 있다면 최종 방출
        if (currentClone.childNodes.length > 0 && currentClone.textContent.trim() !== "") {
            result.push(currentClone);
        }
        return result;
    }

    return [node];
}

function createSectionMasonry(container) {
    // 1단계: container 자식 중 strong 내부 이미지 구조들 평탄화 분할 수행
    const initialNodes = [...container.childNodes];
    initialNodes.forEach(node => {
        if (node.nodeType === Node.ELEMENT_NODE && node.tagName !== "IMG" && node.querySelector("img")) {
            const splitNodes = splitNodeWithImages(node);
            node.replaceWith(...splitNodes);
        }
    });

    const nodes = [...container.childNodes];
    const wrappers = [];
    let currentImageGroup = [];
    let nodesToRemove = [];
    let previousWasBrOrNewline = false; // 연속 줄바꿈 체크

    const flushGroup = (targetNode) => {
        if (currentImageGroup.length === 0) return;

        const wrapper = document.createElement("div");
        wrapper.className = "image-masonry";
        // targetNode가 없으면 container 끝에 추가
        if (targetNode) {
            targetNode.parentNode.insertBefore(wrapper, targetNode);
        } else {
            container.appendChild(wrapper);
        }

        currentImageGroup.forEach(img => {
            const item = document.createElement("div");
            item.className = "image-masonry-item";
            item.style.overflow = "hidden";
            const cleanImg = document.createElement("img");
            Object.assign(cleanImg.style, {
                width: "100%",
                height: "100%",
                objectFit: "cover"
            });

            const realSrc = img.getAttribute("ess-data") || img.getAttribute("data-src") || img.src;
            if (realSrc) {
                cleanImg.src = realSrc;
            }
            item.appendChild(cleanImg);
            wrapper.appendChild(item);
        });

        // 수집된 이미지 노드들과 찌꺼기들 제거
        nodesToRemove.forEach(node => node.remove());

        wrappers.push(wrapper);
        currentImageGroup = [];
        nodesToRemove = [];
    };

    nodes.forEach((node) => {
        // 1. Element 노드인 경우 (태그)
        if (node.nodeType === Node.ELEMENT_NODE) {
            const style = window.getComputedStyle(node);
            if (style.display === 'none') {
                node.remove();
                return;
            }

            const imgs = node.tagName === "IMG" ? [node] : [...node.querySelectorAll("img")];

            if (imgs.length > 0) {
                currentImageGroup.push(...imgs);
                nodesToRemove.push(node);
                previousWasBrOrNewline = false;
            } else {
                const text = node.textContent.trim();
                const isBr = node.tagName === "BR";

                if (isBr) {
                    if (previousWasBrOrNewline) {
                        node.remove(); // 연속된 BR 제거
                    } else {
                        previousWasBrOrNewline = true;
                    }
                } else {
                    if (text !== "") previousWasBrOrNewline = false;
                }

                // 이미지 그룹 수집 중 무시할 요소들
                if (currentImageGroup.length > 0) {
                    const isAttachmentInfo =
                        text === "" ||
                        /\.(jpg|jpeg|png|gif|webp|bmp)/i.test(text) ||
                        node.querySelector('.xw1, .xg1') ||
                        isBr;

                    if (isAttachmentInfo) {
                        nodesToRemove.push(node);
                        return;
                    }
                }

                // 유의미한 텍스트 태그를 만나면 그룹 마감
                if (currentImageGroup.length > 0 && text !== "") {
                    flushGroup(node);
                }
            }
        }
        // 2. Text 노드인 경우 (태그 밖의 텍스트)
        else if (node.nodeType === Node.TEXT_NODE) {
            const text = node.textContent.trim();

            if (text === "") {
                // 단순 공백/줄바꿈 문자열 처리
                if (currentImageGroup.length > 0) {
                    nodesToRemove.push(node); // 이미지 사이의 공백은 제거 대상
                }
            } else {
                // 진짜 텍스트가 들어있는 경우
                if (currentImageGroup.length > 0) {
                    // 파일명 같은 텍스트인지 한 번 더 체크
                    if (/\.(jpg|jpeg|png|gif|webp|bmp)/i.test(text)) {
                        nodesToRemove.push(node);
                    } else {
                        flushGroup(node);
                        previousWasBrOrNewline = false;
                    }
                } else {
                    previousWasBrOrNewline = false;
                }
            }
        }
    });

    // 마지막 남은 그룹 처리
    if (currentImageGroup.length > 0) {
        flushGroup(null);
    }

    return wrappers;
}

function collectImageData(items) {

    return items.map(item => {
        const img = item.querySelector('img');
        if (!img) return null;
        return {
            element: item,
            width: img.naturalWidth,
            height: img.naturalHeight
        };

    }).filter(data =>
        data &&
        (data.width > 1 && data.height > 1)
    );
}

function buildAverageHeights(data, threshold = 20) {
    //console.log('Building average heights with threshold:', data, threshold);
    const parsedSizes = [...data];
    parsedSizes.sort((a, b) => a.height - b.height);

    const groups = [];
    let currentGroup = [];

    for (const item of parsedSizes) {
        if (currentGroup.length === 0) {
            currentGroup.push(item);
        } else {
            const currentAverage =
                currentGroup.reduce((sum, g) => sum + g.height, 0) / currentGroup.length;

            if (Math.abs(item.height - currentAverage) <= threshold) {
                currentGroup.push(item);
            } else {
                groups.push(currentGroup);
                currentGroup = [item];
            }
        }
    }
    if (currentGroup.length > 0) groups.push(currentGroup);

    // --- 최적화 포인트: 평탄화(Flatten)하여 직접 매핑 ---
    const finalMapping = [];

    groups.forEach(group => {
        // 1. 그룹 내 유니크 높이로 평균 계산
        const uniqueHeights = [...new Set(group.map(item => item.height))];
        const sumUnique = uniqueHeights.reduce((sum, h) => sum + h, 0);
        const averageHeight = Math.round(sumUnique / uniqueHeights.length);

        // 2. 해당 그룹에 속한 모든 아이템에 평균값을 미리 할당
        group.forEach(item => {
            finalMapping.push({
                height: item.height,
                averageHeight: averageHeight
            });
        });
    });

    return finalMapping;
}

function optimizeSingleLayout(container, columnCount = 3, maxHeight = 600, minWidth = 140) {
    const allItems = Array.from(container.querySelectorAll('.image-masonry-item'));
    const imageData = collectImageData(allItems);
    const validItems = new Set(imageData.map(data => data.element));

    allItems.forEach(item => {
        item.style.display = validItems.has(item) ? '' : 'none';
    });

    if (!imageData.length) {
        console.log('No valid images found for masonry layout.', container);
        container.style.display = 'none';
        return;
    }

    const heightSimilarityThreshold = 20;
    const ratioSimilarityThreshold = 0.08;
    const gap = 4;
    const containerWidth = Math.floor(container.getBoundingClientRect().width);
    if (containerWidth <= 0) return;

    const maxWidth = Math.max(
        1,
        Math.floor((containerWidth - gap) / Math.max(1, columnCount))
    );
    const normalizedMinWidth =
        Number.isFinite(minWidth) ? Math.max(0, minWidth) : 200;

    const applyHeightLimit = (width, height, ratio) => {
        let adjustedWidth = width;
        let adjustedHeight = height;

        if (adjustedHeight > maxHeight) {
            adjustedHeight = maxHeight;
            adjustedWidth = adjustedHeight * ratio;
        }
        if (adjustedWidth < normalizedMinWidth) {
            adjustedWidth = normalizedMinWidth;
            adjustedHeight = adjustedWidth / ratio;
        }
        if (adjustedWidth > maxWidth) {
            adjustedWidth = maxWidth;
            adjustedHeight = adjustedWidth / ratio;
        }

        return { width: adjustedWidth, height: adjustedHeight };
    };

    const createSizeGroups = data => {
        const groups = [];
        data.forEach(item => {
            let group = groups.find(candidate =>
                Math.abs(item.height - candidate.averageHeight) <= heightSimilarityThreshold &&
                Math.abs(item.ratio - candidate.averageRatio) <= ratioSimilarityThreshold
            );
            if (!group) {
                group = {
                    averageHeight: item.height,
                    averageRatio: item.ratio,
                    count: 0,
                    items: []
                };
                groups.push(group);
            }
            group.count++;
            group.averageHeight += (item.height - group.averageHeight) / group.count;
            group.averageRatio += (item.ratio - group.averageRatio) / group.count;
            group.items.push(item);
        });
        return groups;
    };

    imageData.forEach((data, index) => {
        const img = data.element.querySelector('img');
        data.ratio = getAspectRatio(data.element, img);
        data.index = index;
    });

    // Normalize original-size groups before regrouping their adjusted dimensions.
    const originalSizeGroups = createSizeGroups(
        imageData.map(data => ({ ...data, height: data.height, ratio: data.ratio }))
    );
    const adjustedItems = [];
    originalSizeGroups.forEach(group => {
        group.items.forEach(item => {
            const size = applyHeightLimit(
                group.averageHeight * item.ratio,
                group.averageHeight,
                item.ratio
            );
            adjustedItems.push({
                ...item,
                w: Math.round(size.width / 2) * 2,
                h: Math.round(size.height / 2) * 2
            });
        });
    });

    const adjustedSizeGroups = createSizeGroups(
        adjustedItems.map(item => ({ ...item, height: item.h, ratio: item.ratio }))
    );
    const frequencyByIndex = new Array(imageData.length);
    adjustedSizeGroups.forEach(group => {
        group.items.forEach(item => {
            frequencyByIndex[item.index] = group.count;
        });
    });

    const heightProfile = buildAverageHeights(
        adjustedItems.map(item => ({ height: item.h })),
        heightSimilarityThreshold
    );
    const averageHeightBySize = new Map(
        heightProfile.map(item => [item.height, item.averageHeight])
    );
    adjustedItems.forEach(item => {
        const targetHeight = averageHeightBySize.get(item.h);
        const size = applyHeightLimit(
            targetHeight * item.ratio,
            targetHeight,
            item.ratio
        );
        item.w = Math.round(size.width / 2) * 2;
        item.h = Math.round(size.height / 2) * 2;
    });

    adjustedItems.sort((a, b) =>
        frequencyByIndex[b.index] - frequencyByIndex[a.index] || a.index - b.index
    );

    // Include the gap in each packed footprint so the rendered images stay separated.
    const shrinkThreshold = 0.85;
    const packer = new MaxRectsSkylinePacker(
        containerWidth + gap,
        null,
        gap
    );
    const dataById = new Map(adjustedItems.map(item => [String(item.index), item]));
    const packed = packer.pack(
        adjustedItems.map(item =>
            new ImageItem(
                item.index,
                item.w + gap,
                item.h + gap,
                Math.min(normalizedMinWidth, item.w)
            )
        ),
        { shrinkThreshold }
    );

    let totalHeight = 0;
    packed.forEach(({ item, rect }) => {
        const data = dataById.get(item.id);
        data.w = item.width - gap;
        data.h = item.height - gap;
        data.element.style.position = 'absolute';
        data.element.style.width = `${data.w}px`;
        data.element.style.height = `${data.h}px`;
        data.element.style.left = `${rect.x}px`;
        data.element.style.top = `${rect.y}px`;
        totalHeight = Math.max(totalHeight, rect.y + data.h);
    });

    container.style.height = `${totalHeight}px`;
    updateMasonryImageStatus(container, columnCount, maxHeight, minWidth);
}

function getAspectRatio(item, img) {
    item.setAttribute('wh', `${img.naturalWidth}/${img.naturalHeight}`);
    const ratio = img.naturalWidth / img.naturalHeight;
    item.setAttribute('ar', `${(Math.round(ratio * 100) / 100).toFixed(2)}`);
    return ratio;
}
