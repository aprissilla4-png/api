/**
 * ===================================================================
 * VARIABEL GLOBAL
 * ===================================================================
 */
// Variabel untuk fitur Berita
let newsLoaded = false;
const NEWS_API_KEY = '2fa4ed0c83bf408882b74546d0f39829'; // API Key Berita Anda
// Variabel untuk Clerk Authentication
const CLERK_PUBLISHABLE_KEY = "pk_test_Y29tcG9zZWQtZ3JpZmZvbi00My5jbGVyay5hY2NvdW50cy5kZXYk";
/**
 * ===================================================================
 * FUNGSI-FUNGSI UNTUK FITUR GEMINI AI
 * ===================================================================
 */
// --- FUNGSI UNTUK MEMANGGIL GEMINI API ---
async function callGeminiAPI(prompt) {
    // Fungsi retry ini akan mencoba ulang jika panggilan API gagal
    return retryWithExponentialBackoff(async () => {
        const apiKey = "AIzaSyAJR1vJIfEDAKIY42ZbWb3qNcVwiATWxdY"; // API Key Gemini Anda
        const apiUrl = `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash-latest:generateContent?key=${apiKey}`;
        const payload = {
            contents: [{
                parts: [{
                    text: prompt
                }]
            }]
        };
        const response = await fetch(apiUrl, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(payload)
        });
        if (!response.ok) {
            const errorData = await response.json();
            console.error("API Error Response:", errorData);
            throw new Error(`API request failed: ${errorData.error?.message || response.status}`);
        }
        const result = await response.json();
        if (result.candidates && result.candidates[0].content?.parts[0]?.text) {
            return result.candidates[0].content.parts[0].text;
        } else {
            if (result.candidates && result.candidates[0].finishReason) {
                throw new Error(`Permintaan AI dihentikan: ${result.candidates[0].finishReason}`);
            }
            console.error("Invalid API Response Structure:", result);
            throw new Error("Gagal memproses respons dari AI. Struktur tidak valid.");
        }
    });
}
// --- FUNGSI BANTUAN UNTUK RETRY API CALL ---
async function retryWithExponentialBackoff(func, maxRetries = 3, initialDelay = 1000) {
    let delay = initialDelay;
    for (let i = 0; i < maxRetries; i++) {
        try {
            return await func();
        } catch (error) {
            console.error(`Attempt ${i + 1} failed. Retrying in ${delay}ms...`, error);
            if (i === maxRetries - 1) throw error;
            await new Promise(resolve => setTimeout(resolve, delay));
            delay *= 2;
        }
    }
}
// --- FUNGSI OTAK AI ---
async function getAiPlannerResponse(destination, duration, interests) {
    const interestsText = interests.length > 0 ? `dengan minat khusus pada ${interests.join(', ')}` : 'yang seimbang antara wisata alam, budaya, dan kuliner';
    const prompt = `Buatkan rencana perjalanan (itinerary) yang detail dan menarik selama ${duration} hari di kota ${destination}, Indonesia. Rencana ini ditujukan untuk turis domestik. Gunakan heading <h4> untuk setiap hari (contoh: <h4>Hari 1: Petualangan Dimulai</h4>). Untuk setiap hari, berikan rekomendasi aktivitas pagi, siang, dan malam dalam bentuk daftar poin (<ul> dan <li>). Sertakan juga rekomendasi kuliner khas yang wajib dicoba di kota tersebut. Buat itinerary ini ${interestsText}. Berikan jawaban dalam Bahasa Indonesia.`;
    return await callGeminiAPI(prompt);
}
async function getTravelAiAssistantResponse(type, query) {
    const prompt = `Anda adalah asisten travel untuk aplikasi A-GIN TRAVEL. Jawab pertanyaan pengguna secara singkat dan jelas (maksimal 2-3 kalimat) dalam Bahasa Indonesia. Konteks pertanyaan adalah tentang perjalanan menggunakan ${type}. Pertanyaan pengguna: "${query}"`;
    return await callGeminiAPI(prompt);
}
async function getTranslation(text, language) {
    const prompt = `Terjemahkan teks berikut ke dalam bahasa ${language}: "${text}"`;
    return await callGeminiAPI(prompt);
}

// ... (di bawah fungsi getTranslation)

async function getAiPriceEstimation(destination, duration) {
    const prompt = `Berikan estimasi biaya perjalanan hemat (backpacker) untuk 1 orang selama ${duration} hari di ${destination}. Fokus pada biaya esensial seperti penginapan murah, makan di tempat lokal, dan transportasi umum. Berikan jawaban dalam format Rupiah (IDR) dalam bentuk rentang harga. Contoh: "Estimasi biaya: IDR 3.000.000 - 4.500.000". Hanya berikan kalimat estimasi biaya tersebut, tanpa penjelasan tambahan.`;
    return await callGeminiAPI(prompt);
}

async function getAiChatResponse(userQuery) {
    // Di versi lebih lanjut, Anda bisa mengirimkan riwayat percakapan di sini
    const prompt = `Anda adalah "A-GIN AI", asisten travel virtual yang ramah dan informatif untuk aplikasi A-GIN TRAVEL. Jawab pertanyaan pengguna berikut ini seputar traveling (destinasi, tips, budaya, transportasi, dll) di seluruh dunia. Berikan jawaban yang singkat, jelas, dan bermanfaat dalam Bahasa Indonesia. Pertanyaan: "${userQuery}"`;
    return await callGeminiAPI(prompt);
}

window.addEventListener('load', () => {
    const splash = document.getElementById('splash-screen');
    setTimeout(() => {
        if (splash) {
            splash.classList.add('hidden');
        }
    }, 2500); // 2.5 detik
});
// Memuat Clerk.js secara dinamis
const clerkScript = document.createElement('script');
clerkScript.setAttribute('data-clerk-publishable-key', CLERK_PUBLISHABLE_KEY);
clerkScript.async = true;
clerkScript.src = `https://cdn.jsdelivr.net/npm/@clerk/clerk-js@latest/dist/clerk.browser.js`;
clerkScript.crossOrigin = "anonymous";
document.head.appendChild(clerkScript);

document.addEventListener('DOMContentLoaded', () => {
    
    // --- SETUP UNTUK FITUR CHAT ---
    const sendButton = document.getElementById('send-button');
    const messageInput = document.getElementById('chat-input');
    const chatTabButton = document.getElementById('chat-tab-button'); // GANTI DENGAN ID TOMBOL TAB CHAT ANDA
    if (sendButton && messageInput) {
        sendButton.addEventListener('click', sendMessage);
        messageInput.addEventListener('keypress', (event) => {
            if (event.key === 'Enter') {
                event.preventDefault(); // Mencegah baris baru di input
                sendMessage();
            }
        });
    }
    // Panggil startChat() saat pengguna mengklik tab chat
    if (chatTabButton) {
        chatTabButton.addEventListener('click', () => {
            // Cek jika Clerk sudah siap dan user sudah login
            if (window.Clerk && window.Clerk.user) {
                const userId = window.Clerk.user.id;
                // Cek agar tidak memulai koneksi berulang kali
                if (!sb || sb.connectionState !== 'OPEN') {
                    startChat(userId);
                }
            } else {
                console.log("Menunggu Clerk siap atau pengguna login...");
                // Anda mungkin perlu menampilkan pesan untuk login terlebih dahulu
            }
        });
    }
});


