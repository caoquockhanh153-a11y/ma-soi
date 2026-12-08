# MA SÓI LEGENDS – V14 (bản hợp nhất)

Gộp 2 bản `ma-soi-ugtu` (V13) và `ma-soi-legends` thành một:

| Lấy từ bản V13 (ugtu) | Lấy từ bản Legends |
|---|---|
| 40 vai + 7 kịch bản làng, quản trò đọc từng bước | Máy chủ chạy toàn bộ luật chơi (không gian lận, F12 không lộ vai) |
| Tố cáo có lý do, bào chữa, emote, sẵn sàng | Mic **luôn mở** mọi pha, chỉ tắt khi bị Phù phép câm / Phù thủy già đuổi |
| Ví vàng/kim cương, cửa hàng, nhiệm vụ, thành tựu, BXH | Thưởng do máy chủ tự tính từ ván thật (không cần dựng ván giả) |
| Chơi nhanh, phòng hot, nhạc nền mp3, giao diện ngang | TURN Metered qua máy chủ, nút thêm bot để chơi thử |
| Cài app (PWA), giữ màn hình sáng | Nền lâu đài dưới trăng, tự nối lại khi rớt mạng |

Chủ phòng có thêm 2 công tắc (mặc định TẮT): "Ban đêm chỉ Sói nghe nhau" và "Người chết chỉ nói với người chết".

## Cập nhật lên link ma-soi-ugtu.onrender.com
1. Giải nén zip. Vào GitHub repo **ma-soi** → **Add file → Upload files**.
2. Mở thư mục đã giải nén, **Ctrl+A**, kéo thả tất cả vào GitHub → **Commit changes**.
3. Render → dịch vụ **ma-soi** → **Environment** → thêm:
   - `METERED_DOMAIN` = `masoikhanh153.metered.live`
   - `METERED_API_KEY` = API Key của Metered
   → **Save, rebuild, and deploy**.
4. Chờ **Live**, mở web, bấm **Ctrl+Shift+R**.
5. Kiểm tra: mở `https://ma-soi-ugtu.onrender.com/health` → thấy `"v":"14.0.0"` là đúng bản mới.

## Giữ vàng/kim cương vĩnh viễn (khuyên làm)
Không làm bước này thì ví vẫn chạy, nhưng sẽ bị xoá mỗi khi Render khởi động lại (gói miễn phí ngủ sau 15 phút).
1. Firebase → dự án `ma-soi-9eb1c` → ⚙️ Project settings → **Service accounts** → **Generate new private key**.
2. Render → `ma-soi` → Environment → Key `FIREBASE_SERVICE_ACCOUNT`, Value = toàn bộ nội dung file .json.
3. Save → chờ Live. Mở `/health` thấy `"wallet":"firebase"` là xong.
**Không gửi file .json đó cho ai, không đưa lên GitHub.**

## Chạy thử trên máy
`node server.js` rồi mở http://localhost:3000 (điện thoại phải xoay ngang).
