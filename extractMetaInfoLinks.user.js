// ✅ 전역 해상도 맵
const resolutionMap = {
    '3840': ['3840x2160', 'uhd', 'ultrahd', '4k', '2160p'],
    '1920': ['1440x1080', '1920x1080', '2048x1080', '2560x1440', 'bd', 'fhd', 'fullhd', '1080p', '1440p', '藍光原檔'],
    '1280': ['1280x720', '1280x960', '720p'],
    '720': ['720x'],
    '480': ['480x270', '480p', '360p', '240p'],
    'other': []
};

function GetFileName(url) {
    let name = decodeURIComponent(url).split('/').pop()?.replace('.html', '');
    return name.substring(0, name.lastIndexOf('.'));
}

function createResolutionRegex(keywords) {
    const patterns = keywords.map(k => {
        if (k.includes('x') && k.endsWith('x')) {
            // '720x'와 같은 패턴은 뒤에 숫자가 와야 하므로 \b 대신 \d+를 사용합니다.
            // 예: 720x540을 매칭하기 위해 '720x' -> '720x\d+' 패턴으로 변환
            // *주의: 이렇게 하면 720x로 시작하는 모든 해상도를 포괄합니다.
            return `${k}\\d+`;
        }
        // 대부분의 키워드 ('4k', 'uhd', '1080p' 등)는 독립된 단어로 매칭되도록 \b 사용
        return `\\b${k}\\b`;
    });

    // 패턴들을 |(OR)로 연결하고 대소문자를 무시(i)하는 정규식 객체를 생성
    const pattern = patterns.join('|');
    return new RegExp(pattern, 'i');
}

// 3. resolutionMap을 기반으로 resolutionRegexMap을 동적으로 생성
const resolutionRegexMap = {};

for (const [key, keywords] of Object.entries(resolutionMap)) {
    if (keywords.length > 0) {
        resolutionRegexMap[key] = createResolutionRegex(keywords);
    }
}

// ✅ 해상도 정규식 추출
function getStandardResolution(text) {
    const lowerText = text.toLowerCase();
    let matchedKey = null;

    for (const [key, regex] of Object.entries(resolutionRegexMap)) {
        if (regex.test(lowerText)) {
            /*
            if (matchedKey && matchedKey !== key) {
                // 이미 다른 그룹을 매칭한 적이 있으면 null 반환
                return null;
            }
            */
            console.log(`[매칭 성공] 입력: ${lowerText}, 키: ${key}`);
            matchedKey = key;
        }
    }
    return matchedKey;
}

// ✅ 해상도 블록 생성 (수정본)
function groupResolution(div, siteRule = {}) {
    return new Promise((resolve) => {
        const cloneArea = div.cloneNode(true);
        // 링크 텍스트가 해상도 매칭에 방해되지 않도록 비움
        Array.from(cloneArea.querySelectorAll('a')).forEach(link => link.textContent = '');

        let groups = {};
        const childrenNodes = Array.from(cloneArea.childNodes);
        let currentRes = null; // 현재 매칭 중인 해상도를 기억하는 변수

        for (const el of childrenNodes) {
            const text = el?.textContent || '';
            const res = getStandardResolution(text);

            // 1. 새로운 해상도 키워드를 발견하면 기준 해상도(currentRes)를 갱신합니다.
            // (연속된 동일 해상도가 들어와도 갱신되거나 유지되도록 단순화)
            if (res) {
                currentRes = res;
                if (!groups[currentRes]) groups[currentRes] = [];
            }

            // 2. 현재 기준 해상도가 잡혀있는 상태라면, 엘리먼트 내부에 있는 링크들을 수집하여 누적합니다.
            if (currentRes && el.nodeType === Node.ELEMENT_NODE) {
                // 노드 하위에 존재하는 링크 추출
                const linksInNode = Array.from(el.querySelectorAll('a'))
                    .filter(link => siteRule.filterLinksRegex.test(link.href) && !siteRule.SKIPFILTER.test(link.href));

                // 만약 노드 자체(el)가 <a> 태그인 경우도 처리
                if (el.tagName === 'A' && siteRule.filterLinksRegex.test(el.href) && !siteRule.SKIPFILTER.test(el.href)) {
                    linksInNode.push(el);
                }

                if (linksInNode.length > 0) {
                    linksInNode.forEach(a => {
                        // 🔍 중복 주소(href) 체크: 이미 같은 링크가 배열에 존재하는지 확인
                        const isDuplicate = groups[currentRes].some(existingA => existingA.href === a.href);

                        // 중복되지 않은 경우에만 추가
                        if (!isDuplicate) {
                            groups[currentRes].push(a);
                        }
                    });
                }
            }
        }
        resolve(groups);
    });
}


function ensureNewlines(div) {
    const clone = div.cloneNode(true);

    // <br>과 <p> 태그 모두 수집
    const targets = clone.querySelectorAll('br, p');

    for (const el of targets) {
        // 다음 형제 노드 확인
        const nextNode = el.nextSibling;

        // 다음 노드가 텍스트 노드이고, 시작 부분에 이미 \n(줄바꿈)이 포함되어 있는지 체크
        const hasNewlineAlready = nextNode &&
            nextNode.nodeType === Node.TEXT_NODE &&
            /^\s*[\r\n]/.test(nextNode.nodeValue);

        // 이미 줄바꿈이 존재하는 경우가 아니라면 줄바꿈(\n) 강제 삽입
        if (!hasNewlineAlready) {
            el.insertAdjacentHTML('afterend', '\n');
        }
    }

    return clone.textContent;
}

// ✅ 메타 정보 추출
function extractMetaInfo(div, siteRule = {}) {
    return new Promise((resolve) => {

        const text = ensureNewlines(div);
        const titleMatch = TITLE_EXPR.test(text);
        const getTitle = titleMatch ? siteRule.getPureTitle(text)?.trim() : text.split('\n').map(s => s.trim()).filter(Boolean)[0]; // siteRule.firstLine 
        const dateMatch = text.match(/(20\d{2}[.\-/]\d{1,2}[.\-/]\d{1,2})/);
        const passwordMatch = text.match(siteRule.passwordRegex);
        const password = passwordMatch ? passwordMatch.pop().trim() : null;


        Promise.resolve(groupResolution(div, siteRule)).then(Blocks => {
            const allLinks = Array.from(div.querySelectorAll('a[href]'))
                .filter(href => siteRule.filterLinksRegex.test(href));

            let resolutionGroups = {};
            allLinks.forEach(link => {
                const fileName = GetFileName(link.href) + ' ' +
                    (/^https?:/.test(link.textContent) && !/\.{3}|…/.test(link.textContent)
                        ? GetFileName(link.textContent)
                        : link.textContent);
                const res = getStandardResolution(fileName) || 'other';
                if (!resolutionGroups[res]) resolutionGroups[res] = [];
                resolutionGroups[res].push(link.href);
            });

            if (Object.keys(Blocks).length > 0) {
                for (const [res, links] of Object.entries(Blocks)) {
                    if (!resolutionGroups[res]) resolutionGroups[res] = [];
                    resolutionGroups[res].push(...links.map(a => a.href));
                }
            }

            // 🧹 중복 제거
            for (const res in resolutionGroups) {
                resolutionGroups[res] = [...new Set(resolutionGroups[res])];
            }

            // 🎯 우선순위 적용
            console.log('우선순위 적용: ', siteRule.useResolution, siteRule.priority, resolutionGroups)
            if (siteRule.useResolution && siteRule.priority?.length) {
                for (const res of siteRule.priority) {
                    if (resolutionGroups[res]?.length) {
                        resolve({
                            title: getTitle || '',
                            date: dateMatch?.[1] || null,
                            password: password,
                            coverImage: siteRule.coverImage,
                            links: resolutionGroups[res],
                            priorityResolution: res,

                        });
                        return;
                    }
                }
            }

            // fallback 전체 병합
            const mergedLinks = Object.values(resolutionGroups).flat();
            resolve({
                title: getTitle,
                date: dateMatch?.[1] || null,
                password: password,
                coverImage: siteRule.coverImage,
                links: [...new Set(mergedLinks)],
                priorityResolution: 'All',
            });
        });
    });
}


// ✅ area 내 그룹 생성 (텍스트 및 소스코드 기반 breakPoint 대응)
function createGroupsFromArea(area, siteRule = {}) {
    return new Promise((resolve) => {
        const childrenNodes = Array.from(area.childNodes);
        const groups = [];
        let currentGroup = document.createElement('div');

        const separatorPoint = siteRule.separatorSelector || [];
        const breakPoint = siteRule.breakPoint || [];

        const separatorSelector = separatorPoint
            .filter(Boolean)
            .map((className) => `.${CSS.escape(className)}`)
            .join(', ');

        const isSeparator = (el) => {
            if (!el || el.nodeType !== Node.ELEMENT_NODE || !el.classList) {
                return false;
            }
            if (separatorPoint.some((className) => el.classList.contains(className))) {
                return true;
            }
            return Boolean(
                separatorSelector &&
                typeof el.querySelector === 'function' &&
                el.querySelector(separatorSelector)
            );
        };

        const separatorIndices = [];
        childrenNodes.forEach((el, idx) => {
            if (isSeparator(el)) separatorIndices.push(idx);
        });

        const firstSeparatorIndex = separatorIndices[0] ?? -1;
        const lastSeparatorIndex = separatorIndices[separatorIndices.length - 1] ?? -1;

        const checkMatch = (pattern, text, html) => {
            if (pattern instanceof RegExp) {
                const safeRegex = pattern.global
                    ? new RegExp(pattern.source, pattern.flags.replace('g', ''))
                    : pattern;
                return safeRegex.test(text) || safeRegex.test(html);
            }
            return text.includes(pattern) || html.includes(pattern);
        };

        for (const [index, el] of childrenNodes.entries()) {
            if (firstSeparatorIndex >= 0 && index < firstSeparatorIndex) {
                continue;
            }

            const textContent = el.textContent || '';
            const htmlContent = el.outerHTML || el.innerHTML || textContent;

            const isBreakPoint = breakPoint.some((pattern) =>
                checkMatch(pattern, textContent, htmlContent)
            );

            if (isBreakPoint) {
                if (lastSeparatorIndex >= 0 && index > lastSeparatorIndex) {
                    break;
                }
                continue;
            }

            if (isSeparator(el) && currentGroup.childNodes.length > 0) {
                groups.push(currentGroup);
                currentGroup = document.createElement('div');
            }

            currentGroup.appendChild(el.cloneNode(true));
        }

        if (currentGroup.childNodes.length > 0) {
            groups.push(currentGroup);
        }

        resolve(groups);
    });
}

// ✅ 메인 파이프라인
function analyzePage(rule) {
    return createGroupsFromArea(rule.area, rule)
        .then(blocks => Promise.all(blocks.map(block => extractMetaInfo(block, rule))))
        .then(metas => {

            console.log('그룹별 결과: ', metas);
            // 비교를 위해 resolutionMap의 키들을 미리 배열로 만들어 둡니다.
            const resolutionKeys = Object.keys(resolutionMap);

            const filteredMetas = metas.filter(meta => Object.keys(meta).some(key => resolutionKeys.includes(key)) || meta.links?.length > 0);
            console.log('그룹별 filter 결과: ', filteredMetas);

            console.log('[✅ analyzePage Final Extracted]', filteredMetas);
            return filteredMetas;
        });
}
