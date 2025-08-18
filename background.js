// HUSS 백그라운드 서비스 워커 - 네이버 뉴스 클릭베이트 분석기

// 익스텐션 설치 시 초기화
chrome.runtime.onInstalled.addListener(() => {
    console.log('HUSS 뉴스 분석기가 설치되었습니다.');
    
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

// API 호출 함수 (CORS 우회를 위해 백그라운드에서 실행)
async function callAnalysisAPI(newsUrl) {
    try {
        console.log('백그라운드에서 API 호출 시작:', newsUrl);
        
        const response = await fetch('http://210.119.33.7:4610/predict', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                url: newsUrl
            })
        });
        
        if (!response.ok) {
            throw new Error(`API 호출 실패: ${response.status} ${response.statusText}`);
        }
        
        const result = await response.json();
        console.log('API 응답 성공:', result);
        
        return {
            success: true,
            data: result
        };
        
    } catch (error) {
        console.error('API 호출 오류:', error);
        
        return {
            success: false,
            error: error.message,
            // 오류 시 기본값 반환
            data: {
                clickbaitScore: 50,
                misinformationScore: 50,
                foundKeywords: [],
                error: true
            }
        };
    }
}

// 메시지 처리 (API 호출 기능 추가)
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
    switch (request.action) {
        case 'analyzeNews':
            // 뉴스 분석 API 호출 (백그라운드에서 실행)
            callAnalysisAPI(request.newsUrl).then(result => {
                sendResponse(result);
            });
            return true; // 비동기 응답
            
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