/**
 * Skyline Masonry Layout Manager
 */

/*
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
                }else if (
                    realAvailableW >= item.w * this.minWidthPercent &&
                    realAvailableW >= this.minWidth
                ) {
                    const candidateW = Math.floor(realAvailableW / 2) * 2;
                    const candidateY =
                        this.findSafeYAt(candidateX, currentMaxY, candidateW, item.h);
                    if (candidateY < bestY) {
                        bestY = candidateY;
                        finalX = candidateX;
                        finalW = candidateW;
                        targetIdx = i;
                    }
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
*/

/**
 * Skyline + MaxRects 스타일 Best-Fit + Bounded Vertical Stack Layout Manager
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
        this.skyline = [{ x: 0, y: 0, w: containerWidth }];
    }

    even(val) {
        return Math.round(val / 2) * 2;
    }

    floorEven(val) {
        return Math.floor(val / 2) * 2;
    }

    /**
     * 남은 후보 목록(items) 중 현재 공간에 가장 잘 맞는 아이템을 골라 연속 배치
     */
    placeRemainingItems(items) {
        const pool = [...items];

        while (pool.length > 0) {
            // 1. 먼저 인접 높은 블록(또는 옆 스카이라인) 하단을 넘지 않는 세로 스택 시도
            const stackedCount = this.tryPlaceBoundedVerticalStack(pool);
            if (stackedCount > 0) continue;

            // 2. 남은 후보 중 현재 가장 낮은 스카이라인/빈틈에 가장 잘 맞는 후보 선택
            let bestPick = null;

            for (let idx = 0; idx < pool.length; idx++) {
                const candidate = pool[idx];
                const plan = this.findPlacementPlan(candidate);
                if (!plan) continue;

                const score = this.scorePlacement(candidate, plan, idx);
                if (!bestPick || score < bestPick.score) {
                    bestPick = { idx, item: candidate, plan, score };
                }
            }

            if (bestPick) {
                const { idx, item, plan } = bestPick;
                const finalized = this.commitPlacement(item, plan);
                if (finalized === 'RETRY') {
                    // finalizeRowsBefore로 스카이라인이 갱신되었으므로 같은 pool로 재탐색
                    continue;
                }
                pool.splice(idx, 1);
            } else {
                // 어떤 후보도 현재 조건에 맞지 않으면 첫 번째 아이템을 강제 안전 배치
                const fallbackItem = pool.shift();
                this.placeItem(fallbackItem);
            }
        }
    }

    /**
     * 옆 블록의 바닥(limitY)을 넘지 않는 범위 내에서 짧은 동일 규격 이미지들을 세로로 쌓음
     */
    tryPlaceBoundedVerticalStack(pool) {
        if (!pool.length || !this.placedItems.length) return 0;

        // 세로가 긴 아이템들을 기준으로 옆 빈 공간 상한선 탐색
        const tallAnchors = [...this.placedItems].sort((a, b) => (a.y + a.h) - (b.y + b.h));

        for (const anchor of tallAnchors) {
            const limitY = anchor.y + anchor.h;
            const xCandidates = [
                anchor.x - this.gap, // 오른쪽 끝 기준 좌측 정렬용(아래에서 폭 계산)
                anchor.x + anchor.w + this.gap
            ];

            for (let c = 0; c < xCandidates.length; c++) {
                for (let idx = 0; idx < pool.length; idx++) {
                    const seed = pool[idx];
                    if (seed.h >= anchor.h * 0.65) continue;

                    // 같은 규격(비율/높이 유사) 후보들을 모음
                    const groupIndices = [idx];
                    for (let j = 0; j < pool.length; j++) {
                        if (j === idx) continue;
                        const other = pool[j];
                        const sameRatio = Math.abs(other.ratio - seed.ratio) <= 0.1;
                        const sameHeight = Math.abs(other.h - seed.h) <= 12;
                        if (sameRatio && sameHeight) {
                            groupIndices.push(j);
                        }
                    }

                    const unitH = this.even(seed.h);
                    if (unitH <= 0) continue;

                    // 시작 y 결정 (anchor.y 또는 해당 x의 현재 스카이라인 y 중 큰 값)
                    const rawX = c === 0 ? anchor.x - this.gap - seed.w : anchor.x + anchor.w + this.gap;
                    const x = this.even(Math.max(0, rawX));
                    if (x < 0 || x >= this.containerWidth) continue;

                    const startY = Math.max(anchor.y, this.getSkylineYAt(x, Math.min(seed.w, this.containerWidth - x)));
                    if (startY + unitH > limitY) continue;

                    // limitY를 넘지 않는 최대 개수 n 계산: startY + n * unitH + (n - 1) * gap <= limitY
                    const maxByHeight = Math.floor((limitY - startY + this.gap) / (unitH + this.gap));
                    const stackCount = Math.min(groupIndices.length, maxByHeight);
                    if (stackCount < 2) continue; // 최소 2개 이상 세로로 쌓일 때만 스택 처리

                    const totalStackH = stackCount * unitH + (stackCount - 1) * this.gap;
                    const availableW = Math.min(seed.w, this.containerWidth - x);
                    const safeW = this.floorEven(this.getSafeWidthAt(x, startY, totalStackH, availableW));
                    const canCrop =
                        safeW < seed.w &&
                        safeW + this.gap >= seed.w * this.minWidthPercent &&
                        safeW >= this.minWidth;

                    const finalW = this.even(
                        availableW >= seed.w
                            ? seed.w
                            : (canCrop ? safeW : 0)
                    );
                    if (!finalW || x + finalW > this.containerWidth) continue;

                    // 겹침 검사
                    let overlaps = false;
                    for (let k = 0; k < stackCount; k++) {
                        const itemY = startY + k * (unitH + this.gap);
                        const blocked = this.placedItems.some(
                            placed => !this.hasGapFrom(x, itemY, finalW, unitH, placed)
                        );
                        if (blocked) {
                            overlaps = true;
                            break;
                        }
                    }
                    if (overlaps) continue;

                    // 스택 확정 배치 (역순 splice를 위해 인덱스 내림차순 정렬)
                    const chosenIndices = groupIndices.slice(0, stackCount).sort((a, b) => b - a);
                    const chosenItems = chosenIndices.map(i => pool[i]);

                    for (let k = 0; k < chosenItems.length; k++) {
                        const targetItem = chosenItems[k];
                        const itemY = startY + k * (unitH + this.gap);
                        this.applyDomAndState(targetItem, x, itemY, finalW, unitH, true);
                    }

                    chosenIndices.forEach(i => pool.splice(i, 1));
                    return stackCount;
                }
            }
        }

        return 0;
    }

    getSkylineYAt(x, w) {
        const endX = x + w;
        let maxY = 0;
        for (const seg of this.skyline) {
            const segEnd = seg.x + seg.w;
            if (Math.max(x, seg.x) < Math.min(endX, segEnd)) {
                maxY = Math.max(maxY, seg.y);
            }
        }
        return maxY;
    }

    /**
     * 단일 아이템의 최적 스카이라인 / 갭 배치 후보 계산
     */
    findPlacementPlan(item) {
        let bestY = Infinity;
        let targetIdx = -1;
        let finalX = 0;
        let finalW = item.w;
        let finalH = this.even(item.h);
        let fillingGap = false;

        for (let i = 0; i < this.skyline.length; i++) {
            const seg = this.skyline[i];
            const effectiveGap = seg.x === 0 ? 0 : this.gap;

            for (let j = i; j < this.skyline.length; j++) {
                const nextSeg = this.skyline[j];
                const combinedW = (nextSeg.x + nextSeg.w) - seg.x;
                const currentMaxY = Math.max(
                    ...this.skyline.slice(i, j + 1).map(s => s.y)
                );

                const realAvailableW = combinedW - effectiveGap;
                const candidateX = seg.x + effectiveGap;
                const skylineAvailableW = Math.min(item.w, realAvailableW);
                const safeAvailableW = this.getSafeWidthAt(
                    candidateX,
                    currentMaxY,
                    finalH,
                    skylineAvailableW
                );
                const candidateW = this.floorEven(safeAvailableW);
                const canCrop =
                    candidateW < item.w &&
                    candidateW + this.gap >= item.w * this.minWidthPercent &&
                    candidateW >= this.minWidth;

                if (realAvailableW >= item.w || canCrop) {
                    const widthsToTry = [];
                    if (realAvailableW >= item.w) widthsToTry.push(this.floorEven(Math.min(item.w, safeAvailableW)));
                    if (canCrop && candidateW > 0) widthsToTry.push(candidateW);

                    for (const width of widthsToTry) {
                        if (!width || width < this.minWidth) continue;
                        const candidateY = this.findSafeYAt(candidateX, currentMaxY, width, finalH);
                        if (candidateY < bestY) {
                            bestY = candidateY;
                            finalX = candidateX;
                            finalW = width;
                            targetIdx = i;
                        }
                    }
                    if (realAvailableW >= item.w) break;
                } else if (
                    realAvailableW >= item.w * this.minWidthPercent &&
                    realAvailableW >= this.minWidth
                ) {
                    const fallbackW = this.floorEven(
                        this.getSafeWidthAt(candidateX, currentMaxY, finalH, realAvailableW)
                    );
                    if (fallbackW >= this.minWidth) {
                        const candidateY = this.findSafeYAt(candidateX, currentMaxY, fallbackW, finalH);
                        if (candidateY < bestY) {
                            bestY = candidateY;
                            finalX = candidateX;
                            finalW = fallbackW;
                            targetIdx = i;
                        }
                    }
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

        if (targetIdx === -1) return null;

        return {
            x: finalX,
            y: bestY,
            w: this.even(finalW),
            h: finalH,
            fillingGap
        };
    }

    /**
     * 빈 공간 최소화(Best-Fit) 점수 계산 (낮을수록 좋음)
     */
    scorePlacement(item, plan, poolIndex) {
        const w = this.even(plan.w);
        const h = this.even(plan.h);

        // 1. 가로/세로 자투리 공간 페널티 (MaxRects Best-Fit 핵심)
        const widthWaste = Math.max(0, item.w - w);
        const adjacentRightSpace = Math.max(0, this.containerWidth - (plan.x + w));
        const tightFitBonus =
            adjacentRightSpace < this.minWidth ? -180 : -Math.min(120, (w / Math.max(1, this.containerWidth)) * 120);

        // 2. 갭/세로 스택 채우기 우대
        const gapBonus = plan.fillingGap ? -260 : 0;

        // 3. Y 위치가 낮을수록 유리 + 과도한 순서 역전 완화
        const orderPenalty = poolIndex * 6;

        return plan.y * 2.0 + widthWaste * 1.5 + orderPenalty + tightFitBonus + gapBonus;
    }

    commitPlacement(item, plan) {
        if (!plan.fillingGap && this.finalizeRowsBefore(plan.y)) {
            return 'RETRY';
        }
        this.applyDomAndState(item, plan.x, plan.y, plan.w, plan.h, plan.fillingGap);
        return 'PLACED';
    }

    applyDomAndState(item, x, y, w, h, fillingGap) {
        const finalX = Math.round(x);
        const finalY = Math.round(y);
        const finalW = this.even(w);
        const finalH = this.even(h);

        item.w = finalW;
        item.h = finalH;
        item.element.style.position = 'absolute';
        item.element.style.width = `${finalW}px`;
        item.element.style.height = `${finalH}px`;
        item.element.style.left = `${finalX}px`;
        item.element.style.top = `${finalY}px`;

        this.updateSkyline(finalX, finalY, finalW, finalH);
        this.placedItems.push({
            x: finalX,
            y: finalY,
            w: finalW,
            h: finalH
        });

        const row = this.rows.get(finalY) || { items: [], finalized: false };
        row.items.push({ x: finalX, w: finalW, h: finalH, fillingGap });
        this.rows.set(finalY, row);
    }

    placeItem(item) {
        const plan = this.findPlacementPlan(item);
        if (!plan) return null;
        const result = this.commitPlacement(item, plan);
        if (result === 'RETRY') {
            return this.placeItem(item);
        }
        return { x: plan.x, y: plan.y, w: plan.w };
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

            xCandidates.forEach(rawX => {
                const x = this.even(rawX);
                if (x < 0 || x >= this.containerWidth) return;

                let y = anchor.y;
                let attempts = 0;

                while (y + item.h <= anchorBottom && attempts <= this.placedItems.length) {
                    attempts++;
                    const availableW = Math.min(item.w, this.containerWidth - x);
                    const safeW = this.floorEven(
                        this.getSafeWidthAt(x, y, item.h, availableW)
                    );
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
            });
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
        const newSegments = [];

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
        newSegments.sort((a, b) => a.x - b.x);
        this.mergeSkyline(newSegments);
    }

    mergeSkyline(segments) {
        this.skyline = [];
        if (segments.length > 0) {
            let current = segments[0];
            for (let i = 1; i < segments.length; i++) {
                const next = segments[i];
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
            if (img.dataset.loaded === "true" || img.dataset.loaded === "false") {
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
        const missingImages = failedMasonrys.some(item => item.querySelector('img')?.naturalWidth > 1);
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

function optimizeSingleLayout(container, columnCount = 3, maxHeight = 600, minWidth = 140, reCheck = false) {

    const allItems =
        Array.from(container.querySelectorAll('.image-masonry-item'));
    const imageData =
        collectImageData(allItems);

    const validItems = new Set(imageData.map(data => data.element));

    allItems.forEach(item => {
        item.style.display = validItems.has(item) ? '' : 'none';
    });

    console.log(`imageData:`, imageData);

    if (!imageData.length) {
        console.log('No valid images found for masonry layout.', container);
        container.style.display = 'none';
        return;
    }


    const heightSimilarityThreshold = 20;
    const ratioSimilarityThreshold = 0.08;

    const heightProfile =
        buildAverageHeights(imageData, heightSimilarityThreshold);

    const heightMap =
        new Map(heightProfile.map(d => [d.height, d.averageHeight]));

    const sizeGroups = [];
    imageData.forEach((data, index) => {
        const ratio = data.width / data.height;
        let group = sizeGroups.find(candidate =>
            Math.abs(data.height - candidate.averageHeight) <= heightSimilarityThreshold &&
            Math.abs(ratio - candidate.averageRatio) <= ratioSimilarityThreshold
        );

        if (!group) {
            group = {
                averageHeight: data.height,
                averageRatio: ratio,
                count: 0,
                indices: []
            };
            sizeGroups.push(group);
        }

        group.count++;
        group.averageHeight += (data.height - group.averageHeight) / group.count;
        group.averageRatio += (ratio - group.averageRatio) / group.count;
        group.indices.push(index);
    });

    const frequencyByIndex = new Array(imageData.length);
    sizeGroups.forEach(group => {
        group.indices.forEach(index => {
            frequencyByIndex[index] = group.count;
        });
    });

    const items = imageData
        .map((data, index) => ({ data, index }))
        .sort((a, b) => {
            return frequencyByIndex[b.index] - frequencyByIndex[a.index] ||
                a.index - b.index;
        })
        .map(({ data }) => data.element);

    const gap = 4;

    const containerWidth =
        Math.floor(container.getBoundingClientRect().width);

    const maxWidth =
        Math.floor((containerWidth - gap) / columnCount);

    const shrinkThreshold = 0.85;
    const normalizedMinWidth =
        Number.isFinite(minWidth) ? Math.max(0, minWidth) : 200;

    const applyHeightLimit = (width, height, ratio) => {
        if (height <= maxHeight) {
            if (width > 0 && width < normalizedMinWidth) {
                return {
                    width: normalizedMinWidth,
                    height: normalizedMinWidth / ratio
                };
            }
            return { width, height };
        }

        const limitedWidth =
            Math.round(maxHeight * ratio);

        if (limitedWidth < normalizedMinWidth) {
            return {
                width: normalizedMinWidth,
                height: normalizedMinWidth / ratio
            };
        }

        return {
            width: limitedWidth,
            height: maxHeight
        };
    };

    const allCalculatedItems = [];

    let scaleMap = [];

    let i = 0;

    while (i < items.length) {

        let group = [];
        let groupBaseWidthSum = 0;

        // ---------------------------------------------------
        // 그룹 생성
        // ---------------------------------------------------

        while (i < items.length) {

            const item = items[i];
            const img = item.querySelector('img');

            const ratio =
                Math.round(getAspectRatio(item, img) * 1000) / 1000;

            const originalNaturalW =
                img.naturalWidth;

            const originalNaturalH =
                img.naturalHeight;

            const avH =
                heightMap.get(originalNaturalH);

            let tempH = avH;
            let tempW = tempH * ratio;

            // 최대 너비 제한
            if (tempW > maxWidth) {
                tempW = maxWidth;
                tempH = tempW / ratio;
            }

            // 최대 높이 제한 (minWidth를 확보할 수 있는 경우에만 적용)
            const limitedSize =
                applyHeightLimit(tempW, tempH, ratio);

            tempW = limitedSize.width;
            tempH = limitedSize.height;

            // even pixel
            tempW =
                Math.round(tempW / 2) * 2;

            tempH =
                Math.round(tempH / 2) * 2;

            const nextWidth =
                groupBaseWidthSum +
                tempW +
                (group.length > 0 ? gap : 0);

            if (nextWidth > containerWidth) {

                if (nextWidth * shrinkThreshold <= containerWidth) {

                    group.push({
                        element: item,
                        ratio,
                        baseW: tempW,
                        baseH: tempH,
                        origW: originalNaturalW,
                        origH: originalNaturalH
                    });

                    i++;
                }

                break;
            }

            group.push({
                element: item,
                ratio,
                baseW: tempW,
                baseH: tempH,
                origW: originalNaturalW,
                origH: originalNaturalH
            });

            groupBaseWidthSum = nextWidth;

            i++;
        }

        // ---------------------------------------------------
        // Width Shrink
        // ---------------------------------------------------

        const totalGaps =
            (group.length - 1) * gap;

        const availableW =
            containerWidth - totalGaps;

        const currentWSum =
            group.reduce((sum, item) => sum + item.baseW, 0);

        let overflow =
            currentWSum - availableW;

        const minShrinkWidth = normalizedMinWidth;

        if (overflow > 0) {

            const shrinkables =
                group.filter(v => v.baseW > minShrinkWidth);

            const shrinkSum =
                shrinkables.reduce((s, v) => s + v.baseW, 0);

            shrinkables.forEach(item => {

                const ratio =
                    item.baseW / shrinkSum;

                const shrink =
                    overflow * ratio;

                item.baseW =
                    Math.max(
                        minShrinkWidth,
                        Math.round(item.baseW - shrink)
                    );
            });
        }

        // ---------------------------------------------------
        // Cache + Size 계산
        // ---------------------------------------------------

        const groupResults = [];

        group.forEach(item => {

            let usedCache = null;

            const cached =
                scaleMap.find(s =>
                    (
                        Math.abs(s.keyH - item.origH) <= 15 ||
                        Math.abs(s.keyW - item.origW) <= 15
                    ) &&
                    Math.abs(s.ratio - item.ratio) <= ratioSimilarityThreshold
                );

            let finalW;
            let finalH;

            // -----------------------------------------
            // 캐시 사용
            // -----------------------------------------

            if (cached) {

                finalW = cached.finalW;
                finalH = cached.finalH;

                usedCache = cached;

            } else {

                finalW =
                    Math.round(item.baseW);

                if (finalW > 0 && finalW < normalizedMinWidth) {
                    finalW = normalizedMinWidth;
                } else if (finalW > maxWidth) {
                    finalW = Math.max(normalizedMinWidth, maxWidth);
                }

                finalH =
                    Math.round(finalW / item.ratio);

                // 최대 높이 제한 (minWidth를 확보할 수 있는 경우에만 적용)
                const limitedSize =
                    applyHeightLimit(finalW, finalH, item.ratio);

                finalW = limitedSize.width;
                finalH = limitedSize.height;

                // even pixel
                finalW =
                    Math.round(finalW / 2) * 2;

                finalH =
                    Math.round(finalH / 2) * 2;

                const newCache = {
                    keyW: item.origW,
                    keyH: item.origH,
                    ratio: item.ratio,
                    finalW,
                    finalH
                };

                scaleMap.push(newCache);

                usedCache = newCache;
            }

            if (finalW > 0 && finalW < normalizedMinWidth) {
                finalW = normalizedMinWidth;
                finalH =
                    Math.round(finalW / item.ratio);

                const limitedSize =
                    applyHeightLimit(finalW, finalH, item.ratio);

                finalW = limitedSize.width;
                finalH = limitedSize.height;
                usedCache.finalW = finalW;
                usedCache.finalH = finalH;
            }

            groupResults.push({
                item,
                usedCache
            });
        });

        // ---------------------------------------------------
        // Height Cluster Normalize (최빈값 및 빈도수 기준 그룹화로 수정)
        // ---------------------------------------------------

        const normalizeThreshold = 5;
        const heightGroups = [];

        groupResults.forEach(res => {
            const h = res.usedCache.finalH;
            let found = false;

            for (const group of heightGroups) {
                // 그룹의 대표값(여기서는 첫 번째로 들어온 높이)을 기준으로 비교하거나
                // 그룹 내 값들의 현재 평균값과 비교합니다.
                const avg = group.reduce((s, v) => s + v.usedCache.finalH, 0) / group.length;

                if (Math.abs(h - avg) <= normalizeThreshold) {
                    group.push(res);
                    found = true;
                    break;
                }
            }

            if (!found) {
                heightGroups.push([res]);
            }
        });

        // ---------------------------------------------------
        // 그룹별 높이 통일 (가장 많이 등장하는 높이(최빈값)로 통일)
        // ---------------------------------------------------

        heightGroups.forEach(group => {
            // 1. 그룹 내에서 각 높이가 몇 번 등장했는지 카운팅 (빈도수 맵 생성)
            const frequencyMap = new Map();
            group.forEach(res => {
                const h = res.usedCache.finalH;
                frequencyMap.set(h, (frequencyMap.get(h) || 0) + 1);
            });

            // 2. 가장 많이 등장한 높이(최빈값) 찾기
            let targetHeight = group[0].usedCache.finalH; // 기본값 선언
            let maxCount = 0;

            frequencyMap.forEach((count, height) => {
                if (count > maxCount) {
                    maxCount = count;
                    targetHeight = height;
                }
                // 만약 빈도수가 같다면(예: 100px 2개, 105px 2개) 원래 먼저 선점된 값을 유지하거나
                // 필요에 따라 더 작은 값/큰 값을 선택하도록 예외 처리가 가능합니다.
            });

            // 3. 결정된 targetHeight(최빈값)로 그룹 내 모든 아이템 높이 통일
            group.forEach(res => {
                const limitedSize =
                    applyHeightLimit(
                        Math.round(targetHeight * res.item.ratio),
                        targetHeight,
                        res.item.ratio
                    );

                let finalW = limitedSize.width;
                let finalH = limitedSize.height;

                // even pixel 강제
                finalW = Math.round(finalW / 2) * 2;
                finalH = Math.round(finalH / 2) * 2;

                // cache 동기화
                res.usedCache.finalW = finalW;
                res.usedCache.finalH = finalH;

                allCalculatedItems.push({
                    element: res.item.element,
                    w: finalW,
                    h: finalH,
                    ratio: res.item.ratio
                });
            });
        });
    }

    // ---------------------------------------------------
    // 전체 계산 결과 높이 평탄화
    // ---------------------------------------------------

    const normalizeThreshold = 15;
    const calculatedHeightProfile =
        buildAverageHeights(
            allCalculatedItems.map(item => ({ height: item.h })),
            normalizeThreshold
        );
    const calculatedHeightMap =
        new Map(
            calculatedHeightProfile.map(data => [
                data.height,
                data.averageHeight
            ])
        );

    allCalculatedItems.forEach(item => {
        const targetHeight =
            calculatedHeightMap.get(item.h);

        const limitedSize =
            applyHeightLimit(
                Math.round(targetHeight * item.ratio),
                targetHeight,
                item.ratio
            );

        item.w = Math.round(limitedSize.width / 2) * 2;
        item.h = Math.round(limitedSize.height / 2) * 2;
    });

    // ---------------------------------------------------
    // Skyline 배치
    // ---------------------------------------------------

    const layout =
        new SkylineLayout(containerWidth, gap, 0.95, 30, normalizedMinWidth);

    // 같은 크기/비율 그룹을 먼저 배치해 기준 블록 구성
    const sameSizeGroups = new Map();
    allCalculatedItems.forEach(item => {
        const key = `${Math.round(item.w / 10)}_${Math.round(item.h / 10)}`;
        const bucket = sameSizeGroups.get(key) || [];
        bucket.push(item);
        sameSizeGroups.set(key, bucket);
    });

    const prioritySameItems = [];
    const mixedOrSingleItems = [];

    allCalculatedItems.forEach(item => {
        const key = `${Math.round(item.w / 10)}_${Math.round(item.h / 10)}`;
        if ((sameSizeGroups.get(key)?.length || 0) >= 2) {
            prioritySameItems.push(item);
        } else {
            mixedOrSingleItems.push(item);
        }
    });

    layout.placeRemainingItems(prioritySameItems);
    layout.placeRemainingItems(mixedOrSingleItems);

    // ---------------------------------------------------
    // 전체 높이 갱신
    // ---------------------------------------------------

    const totalHeight =
        layout.getMaxHeight();

    container.style.height =
        `${totalHeight}px`;

    updateMasonryImageStatus(container, columnCount, maxHeight, minWidth);
}

function getAspectRatio(item, img) {
    item.setAttribute('wh', `${img.naturalWidth}/${img.naturalHeight}`);
    const ratio = img.naturalWidth / img.naturalHeight;
    item.setAttribute('ar', `${(Math.round(ratio * 100) / 100).toFixed(2)}`);
    return ratio;
}
