// HUSS 익스텐션 - 네이버 뉴스 자동 분석 및 지표 표시

console.log('HUSS 익스텐션 로드됨 - 네이버 뉴스 분석 시작');

// 페이지 로드 완료 후 실행
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initialize);
} else {
    initialize();
}

function initialize() {
    console.log('HUSS 초기화 시작');
    
    // 네이버 뉴스 페이지인지 확인
    if (isNaverNewsPage()) {
        console.log('네이버 뉴스 페이지 감지됨');
        
        // 초기 뉴스 분석
        analyzeNewsArticles();
        
        // 페이지 변화 감지 (무한 스크롤, 탭 변경 등)
        observePageChanges();
        
        // 주기적으로 새로운 뉴스 확인 (10초마다로 변경)
        setInterval(analyzeNewsArticles, 10000);
    }
}

function isNaverNewsPage() {
    const url = window.location.href;
    
    // 네이버 도메인 확인
    if (!url.includes('naver.com')) {
        return false;
    }
    
    // 뉴스 관련 페이지 확인
    const newsIndicators = [
        '.fender-news-portal-container-desk',  // 네이버 뉴스 메인 컨테이너
        '.news_wrap',                          // 뉴스 랩퍼
        '.list_news',                          // 뉴스 리스트
        'div[data-module="NewsStand"]'         // 뉴스스탠드
    ];
    
    return newsIndicators.some(selector => document.querySelector(selector));
}

function analyzeNewsArticles() {
    debugLog('뉴스 기사 분석 시작');
    
    // 다양한 네이버 뉴스 컨테이너 시도
    const possibleContainers = [
        '.fender-news-portal-container-desk',
        '.news_wrap',
        '.list_news',
        '.api_list_news_wrap',
        '.section_headline',
        '[data-module="NewsStand"]'
    ];
    
    let newsContainer = null;
    for (const selector of possibleContainers) {
        newsContainer = document.querySelector(selector);
        if (newsContainer) {
            debugLog(`뉴스 컨테이너 발견: ${selector}`);
            break;
        }
    }
    
    if (!newsContainer) {
        debugLog('뉴스 컨테이너를 찾을 수 없음. 전체 페이지에서 검색...');
        newsContainer = document.body; // 전체 페이지에서 검색
    }
    
    // 다양한 뉴스 제목 셀렉터 시도
    const possibleTitleSelectors = [
        '.sds-comps-text-type-headline1',
        '.news_tit',
        '.list_title',
        '.headline',
        'a[class*="headline"]',
        '.news_title',
        'h2 a',
        'h3 a',
        '.title a'
    ];
    
    let titleElements = [];
    for (const selector of possibleTitleSelectors) {
        const elements = newsContainer.querySelectorAll(selector);
        if (elements.length > 0) {
            titleElements = Array.from(elements);
            debugLog(`제목 요소 발견: ${selector}, 개수: ${elements.length}`);
            break;
        }
    }
    
    if (titleElements.length === 0) {
        debugLog('제목 요소를 찾을 수 없음');
        return;
    }
    
    debugLog(`총 ${titleElements.length}개의 뉴스 제목 분석 시작`);
    
            titleElements.forEach((titleElement, index) => {
            try {
                // 이미 분석된 요소인지 더 강력하게 확인
                if (titleElement.querySelector('.huss-indicator') || 
                    titleElement.hasAttribute('data-huss-analyzed') ||
                    titleElement.closest('[data-huss-analyzed]')) {
                    debugLog(`이미 분석된 제목 스킵: ${index}`);
                    return;
                }
                
                const title = titleElement.textContent.trim();
                if (title && title.length > 5) { // 최소 길이 확인
                    debugLog(`분석 시작 [${index}]: ${title.substring(0, 30)}...`);
                    
                    // 분석 중임을 표시 (중복 방지)
                    titleElement.setAttribute('data-huss-analyzing', 'true');
                    
                    // 로딩 인디케이터 표시
                    showLoadingIndicator(titleElement);
                    
                    // 네이버뉴스 링크 추출 및 분석 수행
                    setTimeout(async () => {
                        try {
                            // 분석 중 상태 재확인 (중복 방지)
                            if (titleElement.hasAttribute('data-huss-analyzed')) {
                                debugLog(`분석 중 중복 감지, 건너뜀 [${index}]`);
                                removeLoadingIndicator(titleElement);
                                return;
                            }
                            
                            // 네이버뉴스 링크 추출
                            const newsUrl = extractNaverNewsUrl(titleElement);
                            debugLog(`네이버뉴스 URL 추출 [${index}]:`, newsUrl);
                            
                            // 분석 API 호출
                            const analysis = await analyzeWithAPI(title, newsUrl);
                            debugLog(`분석 완료 [${index}]:`, analysis);
                            
                            // 분석 완료 표시
                            titleElement.setAttribute('data-huss-analyzed', 'true');
                            titleElement.removeAttribute('data-huss-analyzing');
                            
                            showAnalysisResult(titleElement, analysis);
                                } catch (error) {
            debugLog(`분석 오류 [${index}]:`, error);
            titleElement.removeAttribute('data-huss-analyzing');
            
            // 오류 시 분석 실패 표시
            showAnalysisFailure(titleElement, {
                failed: true,
                reason: 'ANALYSIS_ERROR',
                message: '분석 오류',
                error: error.message
            });
        }
                    }, Math.random() * 1000 + 500);
                } else {
                    debugLog(`제목이 너무 짧음 [${index}]: "${title}"`);
                }
            } catch (error) {
                debugLog(`요소 처리 오류 [${index}]:`, error);
            }
        });
}

function showLoadingIndicator(titleElement) {
    try {
        const indicator = document.createElement('span');
        indicator.className = 'huss-indicator';
        
        const loadingBadge = document.createElement('span');
        loadingBadge.style.cssText = `
            display: inline-block;
            padding: 4px 8px;
            border-radius: 10px;
            font-size: 12px;
            font-weight: 600;
            color: white;
            background: #6b7280;
            margin-left: 6px;
            font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
            vertical-align: top;
            white-space: nowrap;
            flex-shrink: 0;
            box-shadow: 0 1px 3px rgba(0, 0, 0, 0.2);
        `;
        loadingBadge.innerHTML = '분석중';
        
        // CSS 애니메이션을 JS로 구현
        let opacity = 1;
        let direction = -1;
        const pulseInterval = setInterval(() => {
            opacity += direction * 0.1;
            if (opacity <= 0.7) direction = 1;
            if (opacity >= 1) direction = -1;
            loadingBadge.style.opacity = opacity;
        }, 100);
        
        // 인디케이터가 제거될 때 애니메이션도 정리
        loadingBadge.pulseInterval = pulseInterval;
        
        indicator.appendChild(loadingBadge);
        titleElement.appendChild(indicator);
        debugLog('로딩 인디케이터 표시됨');
    } catch (error) {
        debugLog('로딩 인디케이터 표시 오류:', error);
    }
}

function removeLoadingIndicator(titleElement) {
    try {
        const indicator = titleElement.querySelector('.huss-indicator');
        if (indicator) {
            // 애니메이션 정리
            const loadingBadge = indicator.querySelector('span');
            if (loadingBadge && loadingBadge.pulseInterval) {
                clearInterval(loadingBadge.pulseInterval);
            }
            indicator.remove();
            debugLog('로딩 인디케이터 제거됨');
        }
    } catch (error) {
        debugLog('로딩 인디케이터 제거 오류:', error);
    }
}

// 분석 실패 표시 함수
function showAnalysisFailure(titleElement, failureInfo) {
    try {
        debugLog('분석 실패 표시:', failureInfo);
        
        // 기존 로딩 인디케이터 제거
        removeLoadingIndicator(titleElement);
        
        // 분석 완료 표시 (실패도 완료로 간주)
        titleElement.setAttribute('data-huss-analyzed', 'true');
        titleElement.removeAttribute('data-huss-analyzing');
        
        // 실패 인디케이터 생성
        const indicator = document.createElement('span');
        indicator.className = 'huss-indicator';
        indicator.style.cssText = `
            display: inline-flex;
            align-items: flex-start;
            margin-left: 8px;
            flex-shrink: 0;
            flex-basis: auto;
            max-width: none;
            position: relative;
            z-index: 1000;
        `;
        
        const failureBadge = document.createElement('span');
        failureBadge.style.cssText = `
            display: inline-block;
            padding: 4px 8px;
            border-radius: 10px;
            font-size: 12px;
            font-weight: 600;
            color: white;
            background: #6b7280;
            margin-left: 6px;
            font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
            cursor: help;
            vertical-align: top;
            white-space: nowrap;
            flex-shrink: 0;
            flex-basis: auto;
            max-width: none;
            box-shadow: 0 1px 3px rgba(0, 0, 0, 0.2);
            position: relative;
            z-index: 999;
        `;
        
        failureBadge.innerHTML = '분석실패';
        
        // 실패 사유를 툴팁으로 표시
        let tooltipText = `분석 실패: ${failureInfo.message}`;
        if (failureInfo.reason) {
            tooltipText += `\n사유: ${failureInfo.reason}`;
        }
        if (failureInfo.error) {
            tooltipText += `\n상세: ${failureInfo.error}`;
        }
        
        failureBadge.title = tooltipText;
        
        indicator.appendChild(failureBadge);
        titleElement.appendChild(indicator);
        
        debugLog('분석 실패 표시 완료');
        
    } catch (error) {
        debugLog('분석 실패 표시 오류:', error);
    }
}

function showAnalysisResult(titleElement, analysis) {
    try {
        debugLog('분석 결과 표시 시작:', analysis);
        
        // 기존 로딩 인디케이터 제거
        const existingIndicator = titleElement.querySelector('.huss-indicator');
        if (existingIndicator) {
            existingIndicator.remove();
            debugLog('기존 인디케이터 제거됨');
        }
        
        // 분석 실패 처리
        if (analysis.failed) {
            debugLog('분석 실패:', analysis);
            showAnalysisFailure(titleElement, analysis);
            return;
        }
        
        // 분석 결과 검증
        if (!analysis || typeof analysis.clickbaitScore === 'undefined') {
            debugLog('분석 결과가 유효하지 않음:', analysis);
            showAnalysisFailure(titleElement, {
                failed: true,
                reason: 'INVALID_RESULT',
                message: '결과 오류'
            });
            return;
        }
        
        // 분석 결과 표시 (제목 잘림 방지를 위한 레이아웃 개선)
        const indicator = document.createElement('span');
        indicator.className = 'huss-indicator';
        indicator.style.cssText = `
            display: inline-flex;
            align-items: flex-start;
            margin-left: 8px;
            flex-shrink: 0;
            flex-basis: auto;
            max-width: none;
            position: relative;
            z-index: 1000;
        `;
        
        const clickbaitLevel = getScoreLevel(analysis.clickbaitScore);
        const misinfoLevel = getScoreLevel(analysis.misinformationScore);
        
        debugLog(`레벨 계산 완료 - 클릭베이트: ${clickbaitLevel}, 허위정보: ${misinfoLevel}`);
        
        // 작고 간단한 클릭베이트 지표만 표시
        const clickbaitBadge = document.createElement('span');
        
        // 클릭베이트 배지 색상
        let clickbaitColor;
        if (clickbaitLevel === 'low') clickbaitColor = '#10b981';
        else if (clickbaitLevel === 'medium') clickbaitColor = '#f59e0b';
        else clickbaitColor = '#ef4444';
        
        clickbaitBadge.style.cssText = `
            display: inline-block;
            padding: 4px 8px;
            border-radius: 10px;
            font-size: 12px;
            font-weight: 600;
            color: white;
            background: ${clickbaitColor};
            margin-left: 6px;
            font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
            cursor: help;
            vertical-align: top;
            white-space: nowrap;
            flex-shrink: 0;
            flex-basis: auto;
            max-width: none;
            box-shadow: 0 1px 3px rgba(0, 0, 0, 0.2);
            position: relative;
            z-index: 999;
        `;
        
        clickbaitBadge.innerHTML = `${analysis.clickbaitScore}%`;
        // 툴팁에 API 응답 정보 포함
        let tooltipText = `클릭베이트 지수: ${analysis.clickbaitScore}% - ${getClickbaitDescription(analysis.clickbaitScore)}`;
        
        if (analysis.label) {
            tooltipText += `\n분류: ${analysis.label}`;
        }
        if (analysis.usedTitle && analysis.usedTitle !== titleElement.textContent.trim()) {
            tooltipText += `\n분석된 제목: ${analysis.usedTitle.substring(0, 50)}...`;
        }
        
        clickbaitBadge.title = tooltipText;
        
        indicator.appendChild(clickbaitBadge);
        
        // 제목 컨테이너의 레이아웃 개선 (매우 긴 제목도 잘림 방지)
        let targetContainer = titleElement;
        let attempts = 0;
        const maxAttempts = 5;
        
        // 상위 컨테이너들을 순회하면서 적절한 레이아웃 컨테이너 찾기
        while (targetContainer && attempts < maxAttempts) {
            const parent = targetContainer.parentElement;
            if (!parent) break;
            
            // 너비 제한이 있는 컨테이너 찾기
            const computedStyle = window.getComputedStyle(parent);
            if (computedStyle.width && computedStyle.width !== 'auto' && 
                !computedStyle.width.includes('100%')) {
                targetContainer = parent;
                break;
            }
            
            targetContainer = parent;
            attempts++;
        }
        
        // 찾은 컨테이너와 그 하위 요소들에 레이아웃 적용
        if (targetContainer && targetContainer !== titleElement) {
            // 최상위 컨테이너 스타일 설정
            targetContainer.style.cssText = `
                display: flex !important;
                flex-direction: column !important;
                width: 100% !important;
                max-width: none !important;
                overflow: visible !important;
            `;
            
            // 중간 컨테이너들 스타일 설정
            let currentElement = titleElement;
            while (currentElement && currentElement !== targetContainer) {
                const parentEl = currentElement.parentElement;
                if (parentEl && parentEl !== targetContainer) {
                    parentEl.style.cssText = `
                        display: flex !important;
                        flex-direction: row !important;
                        align-items: flex-start !important;
                        flex-wrap: wrap !important;
                        width: 100% !important;
                        max-width: none !important;
                        overflow: visible !important;
                    `;
                }
                currentElement = parentEl;
            }
        }
        
        // 제목 요소의 직접 부모 컨테이너 설정
        const titleContainer = titleElement.parentElement;
        if (titleContainer) {
            titleContainer.style.cssText = `
                display: flex !important;
                align-items: flex-start !important;
                flex-wrap: wrap !important;
                width: 100% !important;
                max-width: none !important;
                overflow: visible !important;
                gap: 4px !important;
            `;
        }
        
        // 제목 요소 자체 스타일 설정
        titleElement.style.cssText = `
            flex: 1 1 auto !important;
            min-width: 0 !important;
            max-width: none !important;
            width: auto !important;
            word-wrap: break-word !important;
            overflow-wrap: break-word !important;
            white-space: normal !important;
            text-overflow: clip !important;
            overflow: visible !important;
            display: inline !important;
        `;
        
        titleElement.appendChild(indicator);
        debugLog('분석 결과 표시 완료');
        
        // 분석 결과를 히스토리에 저장 (네이버뉴스 URL 포함)
        saveToHistory(titleElement.textContent.trim(), analysis.clickbaitScore, analysis.newsUrl);
        
            } catch (error) {
            debugLog('분석 결과 표시 오류:', error);
            showAnalysisFailure(titleElement, {
                failed: true,
                reason: 'DISPLAY_ERROR',
                message: '표시 오류',
                error: error.message
            });
        }
}

function observePageChanges() {
    // MutationObserver로 페이지 변화 감지 (무한 스크롤, 탭 변경 등)
    const observer = new MutationObserver((mutations) => {
        let shouldAnalyze = false;
        
        mutations.forEach((mutation) => {
            if (mutation.type === 'childList' && mutation.addedNodes.length > 0) {
                // 새로운 뉴스 요소가 추가되었는지 확인
                mutation.addedNodes.forEach(node => {
                    if (node.nodeType === Node.ELEMENT_NODE) {
                        if (node.querySelector && node.querySelector('.sds-comps-text-type-headline1')) {
                            shouldAnalyze = true;
                        }
                    }
                });
            }
        });
        
        if (shouldAnalyze) {
            debugLog('새로운 뉴스 콘텐츠 감지됨');
            setTimeout(analyzeNewsArticles, 2000); // 2초 후 분석
        }
    });
    
    observer.observe(document.body, {
        childList: true,
        subtree: true
    });
}

// 네이버뉴스 URL 추출 함수 (연예뉴스 포함 개선 버전)
function extractNaverNewsUrl(titleElement) {
    try {
        debugLog('URL 추출 시작, 제목 요소:', titleElement);
        
        // 1단계: 제목 요소 자체에서 링크 찾기
        let naverNewsUrl = findNaverNewsLink(titleElement);
        if (naverNewsUrl) {
            debugLog('제목 요소에서 직접 링크 발견:', naverNewsUrl);
            return naverNewsUrl;
        }
        
        // 2단계: 제목의 상위 요소들에서 링크 찾기 (더 넓은 범위)
        let currentElement = titleElement;
        for (let i = 0; i < 15; i++) { // 15단계까지 확장
            currentElement = currentElement.parentElement;
            if (!currentElement) break;
            
            debugLog(`상위 요소 탐색 [${i}]:`, currentElement.className || currentElement.tagName);
            
            // 현재 요소에서 네이버뉴스 링크 찾기
            naverNewsUrl = findNaverNewsLink(currentElement);
            if (naverNewsUrl) {
                debugLog(`상위 요소 [${i}]에서 링크 발견:`, naverNewsUrl);
                return naverNewsUrl;
            }
            
            // 형제 요소들에서도 찾기
            if (currentElement.parentElement) {
                const siblings = currentElement.parentElement.children;
                for (let sibling of siblings) {
                    if (sibling !== currentElement) {
                        naverNewsUrl = findNaverNewsLink(sibling);
                        if (naverNewsUrl) {
                            debugLog(`형제 요소에서 링크 발견:`, naverNewsUrl);
                            return naverNewsUrl;
                        }
                    }
                }
            }
        }
        
        // 3단계: 전체 뉴스 아이템 컨테이너에서 찾기
        const newsItemContainer = findNewsItemContainer(titleElement);
        if (newsItemContainer) {
            debugLog('뉴스 아이템 컨테이너 발견:', newsItemContainer);
            naverNewsUrl = findNaverNewsLink(newsItemContainer);
            if (naverNewsUrl) {
                debugLog('뉴스 아이템 컨테이너에서 링크 발견:', naverNewsUrl);
                return naverNewsUrl;
            }
        }
        
        debugLog('네이버뉴스 URL을 찾을 수 없음');
        return null;
        
    } catch (error) {
        debugLog('네이버뉴스 URL 추출 오류:', error);
        return null;
    }
}

// 네이버뉴스 링크 찾기 헬퍼 함수 (연예뉴스 지원 강화)
function findNaverNewsLink(element) {
    if (!element || !element.querySelector) return null;
    
    // 1단계: 특정 선택자로 네이버뉴스 링크 찾기
    const naverNewsSelectors = [
        'a[href*="n.news.naver.com"]',              // 네이버뉴스 직접 링크
        'a[href*="news.naver.com"]',                // 네이버뉴스 일반 링크  
        'a[href*="naver.com"][href*="news"]',       // 네이버 뉴스 포함 링크
        'a[href*="mnews"]',                         // 모바일 뉴스 링크
        'a[href*="naver.com"][href*="article"]',    // 기사 링크
        'a[href*="media.naver.com"]',               // 미디어 네이버 링크
        'a[href*="entertain.naver.com"]',           // 연예 뉴스 링크
        'a[href*="sports.naver.com"]',              // 스포츠 뉴스 링크
        '.sds-comps-profile-info-subtext a[href*="naver.com"]'  // 프로필 정보의 네이버 링크
    ];
    
    for (const selector of naverNewsSelectors) {
        const linkElement = element.querySelector(selector);
        if (linkElement && linkElement.href) {
            debugLog(`링크 발견 (${selector}):`, linkElement.href);
            return linkElement.href;
        }
    }
    
    // 2단계: profile-info-subtext 내의 링크 특별 검사
    const profileSubtextElements = element.querySelectorAll('.sds-comps-profile-info-subtext');
    for (const subtextElement of profileSubtextElements) {
        const links = subtextElement.querySelectorAll('a[href]');
        for (const link of links) {
            if (link.href && link.href.includes('naver.com')) {
                debugLog('프로필 정보에서 네이버 링크 발견:', link.href);
                // 연예뉴스, 스포츠뉴스, 일반뉴스 등 모든 네이버 도메인 허용
                if (link.href.includes('entertain.naver.com') || 
                    link.href.includes('sports.naver.com') ||
                    link.href.includes('news.naver.com') ||
                    link.href.includes('n.news.naver.com') ||
                    link.href.includes('media.naver.com')) {
                    return link.href;
                }
            }
        }
    }
    
    // 3단계: 모든 a 태그를 검사해서 네이버 관련 링크 찾기 (확장된 패턴)
    const allLinks = element.querySelectorAll('a[href]');
    for (const link of allLinks) {
        const href = link.href;
        if (href && href.includes('naver.com')) {
            // 연예, 스포츠, 뉴스 등 다양한 네이버 서비스 링크 허용
            if (href.includes('entertain.naver.com') ||
                href.includes('sports.naver.com') ||
                href.includes('news.naver.com') ||
                href.includes('n.news.naver.com') ||
                href.includes('media.naver.com') ||
                (href.includes('news') || href.includes('article') || href.includes('mnews'))) {
                debugLog('일반 a 태그에서 네이버 뉴스 링크 발견:', href);
                return href;
            }
        }
    }
    
    return null;
}

// 뉴스 아이템 컨테이너 찾기 함수
function findNewsItemContainer(titleElement) {
    let currentElement = titleElement;
    
    // 뉴스 아이템을 나타내는 클래스나 속성 패턴들
    const newsItemIndicators = [
        'news',
        'article', 
        'item',
        'card',
        'story',
        'content',
        'fender',
        'sds-comps'
    ];
    
    for (let i = 0; i < 10; i++) {
        currentElement = currentElement.parentElement;
        if (!currentElement) break;
        
        const className = currentElement.className || '';
        const hasNewsIndicator = newsItemIndicators.some(indicator => 
            className.toLowerCase().includes(indicator)
        );
        
        if (hasNewsIndicator) {
            debugLog(`뉴스 컨테이너 후보 발견 [${i}]:`, className);
            
            // 이 컨테이너가 충분히 큰지 확인 (여러 요소를 포함)
            const childCount = currentElement.children.length;
            if (childCount >= 2) {
                return currentElement;
            }
        }
    }
    
    return null;
}

// 분석 API 호출 함수 (백그라운드 스크립트 통해 호출)
async function analyzeWithAPI(title, newsUrl) {
    debugLog(`API 분석 시작 - 제목: ${title}, URL: ${newsUrl}`);
    
    try {
        if (!newsUrl) {
            debugLog('네이버뉴스 URL이 없어 분석 실패 처리');
            return {
                failed: true,
                reason: 'URL_NOT_FOUND',
                message: 'URL 없음'
            };
        }
        
        // 백그라운드 스크립트를 통해 API 호출 (CORS 우회)
        debugLog('백그라운드로 API 요청 전송:', {
            action: 'analyzeNews',
            newsUrl: newsUrl
        });
        
        const response = await chrome.runtime.sendMessage({
            action: 'analyzeNews',
            newsUrl: newsUrl
        });
        
        debugLog('백그라운드로부터 응답 받음:', {
            success: response.success,
            hasData: !!response.data,
            dataKeys: response.data ? Object.keys(response.data) : [],
            error: response.error
        });
        
        if (response.success) {
            debugLog('백그라운드 API 호출 성공:', response.data);
            debugLog('API 응답 데이터 분석:', {
                probabilities: response.data.probabilities,
                score: response.data.score,
                label: response.data.label,
                label_name: response.data.label_name,
                used_title: response.data.used_title,
                classes: response.data.classes
            });
            
            // API 응답에서 클릭베이트 확률 추출
            let clickbaitScore = 50; // 기본값
            
            debugLog('클릭베이트 점수 계산 시작:', {
                hasProbabilities: !!(response.data.probabilities && Array.isArray(response.data.probabilities)),
                probabilitiesLength: response.data.probabilities ? response.data.probabilities.length : 0,
                probabilities: response.data.probabilities,
                hasScore: !!response.data.score,
                score: response.data.score
            });
            
            if (response.data.probabilities && Array.isArray(response.data.probabilities)) {
                // probabilities 배열의 첫 번째 값이 클릭베이트 확률
                const clickbaitProbability = response.data.probabilities[0];
                clickbaitScore = Math.round(clickbaitProbability * 100); // 0-1 값을 0-100으로 변환
                debugLog(`클릭베이트 확률 추출: ${clickbaitProbability} -> ${clickbaitScore}%`);
            } else if (response.data.score) {
                // score 값이 있는 경우 (normal 확률)
                const normalScore = response.data.score;
                clickbaitScore = Math.round((1 - normalScore) * 100); // normal 확률의 반대값
                debugLog(`Normal 점수에서 클릭베이트 계산: ${normalScore} -> ${clickbaitScore}%`);
            } else {
                debugLog('클릭베이트 점수 계산 실패: probabilities와 score 모두 없음, 기본값 사용:', clickbaitScore);
            }
            
            // API 응답 데이터를 표준 형식으로 변환
            const standardResult = {
                clickbaitScore: clickbaitScore,
                misinformationScore: Math.floor(Math.random() * 40), // 허위정보는 아직 API에서 제공 안함
                foundKeywords: response.data.foundKeywords || [],
                newsUrl: newsUrl,
                analyzedAt: new Date().toISOString(),
                apiResponse: response.data, // 원본 API 응답 보존
                // API 응답 상세 정보 추가
                label: response.data.label_name || 'unknown',
                usedTitle: response.data.used_title || title,
                usedBody: response.data.used_body || ''
            };
            
            debugLog('API 분석 완료 - 최종 결과:', {
                clickbaitScore: standardResult.clickbaitScore,
                misinformationScore: standardResult.misinformationScore,
                newsUrl: standardResult.newsUrl,
                label: standardResult.label,
                usedTitle: standardResult.usedTitle,
                analyzedAt: standardResult.analyzedAt,
                originalApiResponse: response.data
            });
            
            return standardResult;
        } else {
            debugLog('백그라운드 API 호출 실패:', response.error);
            // API 실패 시 분석 실패 반환
            return {
                failed: true,
                reason: 'API_ERROR',
                message: 'API 오류',
                error: response.error
            };
        }
        
    } catch (error) {
        debugLog('API 분석 오류:', error);
        
        // 오류 시 분석 실패 반환
        return {
            failed: true,
            reason: 'NETWORK_ERROR',
            message: '네트워크 오류',
            error: error.message
        };
    }
}

// 데모용 분석 결과 생성 함수
function generateDemoAnalysis(title, newsUrl) {
    // 제목 기반 간단한 분석으로 좀 더 현실적인 결과 생성
    let baseScore = 20; // 기본 점수
    
    // 감정적 키워드 체크
    const emotionalKeywords = [
        '충격', '경악', '발칵', '논란', '폭로', '실화', '대박', '헐',
        '미쳤다', '완전', '진짜', '레전드', '역대급', '최초', '최악',
        '긴급', '속보', '단독', '특종', '화제', '이슈', '놀라운', '깜짝',
        '대반전', '반전', '폭발적', '엄청난', '상상초월', '믿기지않는'
    ];
    
    const foundKeywords = emotionalKeywords.filter(keyword => title.includes(keyword));
    baseScore += foundKeywords.length * 15;
    
    // 제목 길이에 따른 점수
    if (title.length > 40) baseScore += 10;
    if (title.length > 60) baseScore += 10;
    
    // 특수문자 체크
    const specialChars = (title.match(/[!?]{2,}|\.{3,}/g) || []).length;
    baseScore += specialChars * 8;
    
    // 숫자/순위 표현
    if (title.match(/\d+위|TOP\s*\d+|순위|\d+선/i)) baseScore += 12;
    
    // 의문문
    if (title.includes('?')) baseScore += 8;
    
    // 랜덤 요소 추가 (±15점)
    const randomFactor = Math.floor(Math.random() * 31) - 15;
    const finalScore = Math.max(0, Math.min(100, baseScore + randomFactor));
    
    return {
        clickbaitScore: finalScore,
        misinformationScore: Math.floor(Math.random() * 40), // 허위정보는 랜덤
        foundKeywords: foundKeywords,
        newsUrl: newsUrl,
        analyzedAt: new Date().toISOString()
    };
}

function getScoreLevel(score) {
    if (score < 30) return 'low';
    if (score < 70) return 'medium';
    return 'high';
}

function getClickbaitDescription(score) {
    if (score < 30) return '제목이 내용과 잘 일치하며 과장이 적습니다';
    if (score < 70) return '약간의 과장이 있지만 허용 가능한 수준입니다';
    return '제목이 과도하게 자극적이거나 내용과 다를 수 있습니다';
}

function getMisinfoDescription(score) {
    if (score < 30) return '신뢰할 수 있는 출처와 사실 기반 내용으로 보입니다';
    if (score < 70) return '일부 검증이 필요한 내용이 포함되어 있을 수 있습니다';
    return '허위 정보나 편향된 내용이 포함될 위험이 높습니다';
}

// 분석 결과를 백그라운드에 저장 (선택적)
function saveToHistory(title, clickbaitScore, newsUrl) {
    try {
        chrome.runtime.sendMessage({
            action: 'saveAnalysis',
            data: {
                url: window.location.href,
                newsUrl: newsUrl, // 네이버뉴스 URL 추가
                title: title,
                clickbaitScore: clickbaitScore
            }
        });
    } catch (error) {
        debugLog('히스토리 저장 실패:', error);
    }
}

// 디버깅을 위한 로그 함수
function debugLog(message, data = null) {
    console.log(`[HUSS] ${message}`, data || '');
} 