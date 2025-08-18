// HUSS 백그라운드 서비스 워커 - 네이버 뉴스 클릭베이트 분석기

// 익스텐션 설치 시 초기화
chrome.runtime.onInstalled.addListener(() => {
    console.log('HUSS 네이버 뉴스 분석기가 설치되었습니다.');
    
    // 기본 설정 저장
    chrome.storage.local.set({
        analysisHistory: [],
        settings: {
            analysisEnabled: true,
            showPercentage: true
        }
    });
});

// 분석 결과 저장 함수
async function saveAnalysisResult(data) {
    try {
        const result = await chrome.storage.local.get(['analysisHistory']);
        const history = result.analysisHistory || [];
        
        // 최대 50개 기록 유지 (용량 절약)
        if (history.length >= 50) {
            history.shift(); // 가장 오래된 항목 제거
        }
        
        history.push({
            url: data.url,
            newsUrl: data.newsUrl, // 네이버뉴스 URL 저장
            title: data.title,
            clickbaitScore: data.clickbaitScore,
            timestamp: Date.now()
        });
        
        await chrome.storage.local.set({ analysisHistory: history });
        
    } catch (error) {
        console.error('분석 결과 저장 실패:', error);
    }
}

// 설정 조회 함수
async function getSettings() {
    try {
        const result = await chrome.storage.local.get(['settings']);
        return result.settings || {
            analysisEnabled: true,
            showPercentage: true
        };
    } catch (error) {
        console.error('설정 로드 실패:', error);
        return {
            analysisEnabled: true,
            showPercentage: true
        };
    }
}

// 메시지 처리 (필요한 경우를 위해 최소한으로 유지)
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
    switch (request.action) {
        case 'saveAnalysis':
            saveAnalysisResult(request.data);
            sendResponse({ success: true });
            break;
            
        case 'getSettings':
            getSettings().then(settings => {
                sendResponse({ success: true, settings: settings });
            });
            return true; // 비동기 응답
            
        default:
            sendResponse({ error: 'Unknown action' });
    }
}); 