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
            // 이미 분석된 요소인지 확인
            if (titleElement.querySelector('.huss-indicator')) {
                debugLog(`이미 분석된 제목 스킵: ${index}`);
                return;
            }
            
            const title = titleElement.textContent.trim();
            if (title && title.length > 5) { // 최소 길이 확인
                debugLog(`분석 시작 [${index}]: ${title.substring(0, 30)}...`);
                
                // 로딩 인디케이터 표시
                showLoadingIndicator(titleElement);
                
                // 비동기로 분석 수행
                setTimeout(() => {
                    try {
                        const analysis = analyzeTitle(title);
                        debugLog(`분석 완료 [${index}]:`, analysis);
                        showAnalysisResult(titleElement, analysis);
                    } catch (error) {
                        debugLog(`분석 오류 [${index}]:`, error);
                        removeLoadingIndicator(titleElement);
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
            padding: 2px 6px;
            border-radius: 8px;
            font-size: 10px;
            font-weight: 500;
            color: white;
            background: #6b7280;
            margin-left: 4px;
            font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
            vertical-align: middle;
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

function showAnalysisResult(titleElement, analysis) {
    try {
        debugLog('분석 결과 표시 시작:', analysis);
        
        // 기존 로딩 인디케이터 제거
        const existingIndicator = titleElement.querySelector('.huss-indicator');
        if (existingIndicator) {
            existingIndicator.remove();
            debugLog('기존 인디케이터 제거됨');
        }
        
        // 분석 결과 검증
        if (!analysis || typeof analysis.clickbaitScore === 'undefined' || typeof analysis.misinformationScore === 'undefined') {
            debugLog('분석 결과가 유효하지 않음:', analysis);
            return;
        }
        
        // 분석 결과 표시
        const indicator = document.createElement('span');
        indicator.className = 'huss-indicator';
        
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
            padding: 2px 6px;
            border-radius: 8px;
            font-size: 10px;
            font-weight: 500;
            color: white;
            background: ${clickbaitColor};
            margin-left: 4px;
            font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
            cursor: help;
            vertical-align: middle;
        `;
        
        clickbaitBadge.innerHTML = `${analysis.clickbaitScore}%`;
        clickbaitBadge.title = `클릭베이트 지수: ${analysis.clickbaitScore}% - ${getClickbaitDescription(analysis.clickbaitScore)}`;
        
        indicator.appendChild(clickbaitBadge);
        
        titleElement.appendChild(indicator);
        debugLog('분석 결과 표시 완료');
        
        // 분석 결과를 히스토리에 저장
        saveToHistory(titleElement.textContent.trim(), analysis.clickbaitScore);
        
    } catch (error) {
        debugLog('분석 결과 표시 오류:', error);
        removeLoadingIndicator(titleElement);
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

function analyzeTitle(title) {
    debugLog(`제목 분석 시작: ${title}`);
    
    try {
        // 감정적/선동적 키워드 감지
        const emotionalKeywords = [
            '충격', '경악', '발칵', '논란', '폭로', '실화', '대박', '헐',
            '미쳤다', '완전', '진짜', '레전드', '역대급', '최초', '최악',
            '긴급', '속보', '단독', '특종', '화제', '이슈', '놀라운', '깜짝',
            '대반전', '반전', '폭발적', '엄청난', '상상초월', '믿기지않는'
        ];
        
        // 클릭베이트 점수 계산
        let clickbaitScore = 0;
        
        // 제목 길이 점수
        if (title.length > 30) clickbaitScore += 15;
        if (title.length > 50) clickbaitScore += 15;
        
        // 감정적 키워드 점수
        const foundKeywords = emotionalKeywords.filter(keyword => title.includes(keyword));
        clickbaitScore += foundKeywords.length * 12;
        
        // 특수 문자 점수
        const specialChars = (title.match(/[!?]{2,}|\.{3,}/g) || []).length;
        clickbaitScore += specialChars * 10;
        
        // 숫자와 순위 표현
        if (title.match(/\d+위|TOP\s*\d+|순위|\d+선/i)) clickbaitScore += 10;
        
        // 의문문/명령문
        if (title.includes('?') || title.match(/~하세요|~해보세요|~하라/)) clickbaitScore += 8;
        
        // 허위정보 위험도 계산
        let misinformationScore = Math.floor(Math.random() * 30); // 기본 랜덤 (0-30)
        
        // 감정적 키워드가 많으면 위험도 증가
        misinformationScore += foundKeywords.length * 8;
        
        // 특정 패턴이 있으면 위험도 증가
        if (title.match(/카더라|소문|추측|~것으로 보인다|~할 것이다/)) {
            misinformationScore += 20;
        }
        
        // 정치/사회 이슈 관련
        if (title.match(/정치|정부|대통령|국회|선거|정당/)) {
            misinformationScore += 10;
        }
        
        // 최대값 제한
        clickbaitScore = Math.min(clickbaitScore, 100);
        misinformationScore = Math.min(misinformationScore, 100);
        
        const result = {
            clickbaitScore,
            misinformationScore,
            foundKeywords
        };
        
        debugLog(`분석 완료:`, result);
        return result;
        
    } catch (error) {
        debugLog('제목 분석 오류:', error);
        // 기본값 반환
        return {
            clickbaitScore: 50,
            misinformationScore: 50,
            foundKeywords: []
        };
    }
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
function saveToHistory(title, clickbaitScore) {
    try {
        chrome.runtime.sendMessage({
            action: 'saveAnalysis',
            data: {
                url: window.location.href,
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