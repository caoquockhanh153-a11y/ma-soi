# Ma Sói Online – hướng dẫn từ A đến Z

Game Ma Sói chạy trên web, tối đa **18 người**, có **voice chat (mic)**, **quản trò tự động**, âm thanh kịch tính
(sói hú, tiếng giết, tố cáo, bỏ phiếu, treo cổ, nhịp tim…) và **bảng xếp hạng theo tháng**.
Không cần cài thư viện nào (`npm install` không cần), chỉ cần Node.js 18 trở lên.

---
## 1. Chạy thử trên máy bạn (2 phút)

1. Cài Node.js từ https://nodejs.org (bản LTS).
2. Giải nén thư mục, mở Terminal/CMD trong thư mục `masoi`.
3. Gõ: `node server.js`
4. Mở http://localhost:3000 bằng nhiều tab để thử.

> Micro chỉ hoạt động trên **HTTPS** hoặc **localhost**. Muốn bạn bè vào chơi thì phải đưa lên mạng (mục 2).

Kiểm tra game bằng bot (18 bot tự chơi): `node test/sim.js`

## 2. Đưa lên mạng để 18 người cùng chơi

### Cách A – Render.com (miễn phí, khuyên dùng)
1. Tạo tài khoản GitHub, tạo repo mới, tải toàn bộ thư mục này lên.
2. Vào https://render.com → New → **Web Service** → chọn repo.
3. Runtime: **Node**, Build Command: để trống (hoặc `echo ok`), Start Command: `node server.js`, Plan: Free.
   (Hoặc dùng file `render.yaml` có sẵn: New → Blueprint.)
4. Bấm Deploy. Render cho bạn địa chỉ dạng `https://ma-soi-xxxx.onrender.com` (đã có HTTPS, mic dùng được).
5. Gửi link cho bạn bè.

Lưu ý gói miễn phí: server "ngủ" sau ~15 phút không ai vào, lần mở đầu chờ ~1 phút. Ván đang chơi không bị ngắt.

### Cách B – Chạy ở nhà + đường hầm (không cần thuê server)
1. Chạy `node server.js`.
2. Cài cloudflared (https://developers.cloudflare.com/cloudflare-one/connections/connect-networks/downloads/) rồi chạy:
   `cloudflared tunnel --url http://localhost:3000`
3. Nó in ra link `https://xxxx.trycloudflare.com` có HTTPS, gửi cho bạn bè. Tắt máy là game tắt.

### Cách C – Railway / Fly.io / VPS
Dự án có sẵn `Dockerfile`. Với VPS: `node server.js` sau Nginx hoặc Caddy (Caddy tự cấp HTTPS).
**Quan trọng với Nginx:** tắt buffering cho đường dẫn `/api/events` (`proxy_buffering off;`), nếu không trạng thái game bị trễ.

## 3. Cách chơi (gửi cho bạn bè)

- **Vào bằng ID phòng**: người tạo phòng bấm *Tạo phòng riêng* → màn hình hiện **ID 4 ký tự** (ví dụ `K7QM`) và nút *Chép ID*.
  Bạn bè mở web, nhập tên, gõ ID đó vào ô *Vào phòng bằng ID* → web báo "Tìm thấy phòng … x/18 người" → bấm *Vào phòng*. Có thể gửi luôn link `…/?room=K7QM`.
- **Chơi nhanh**: ghép vào phòng công khai bất kỳ còn chỗ. Đủ 6 người tự đếm ngược 30 giây rồi bắt đầu, đủ 18 người bắt đầu ngay, hết ván tự về sảnh.
- Chủ phòng chỉnh luật (thời gian thảo luận, bào chữa, bỏ phiếu; bật/tắt từng vai) rồi bấm **Bắt đầu**. Tối thiểu 4 người (để thử), nên chơi từ 8 người.
- Cho phép dùng micro khi trình duyệt hỏi. **Nên đeo tai nghe.**

### Chia vai tự động
Số Sói: ≤6 người → 1, 7–11 → 2, 12–17 → 3, 18 → 4. Vai đặc biệt: Tiên tri, Bảo vệ, Phù thủy, Thợ săn, Cupid (bật/tắt được), còn lại là Dân.
Ví dụ 18 người: 4 Sói, 1 Tiên tri, 1 Bảo vệ, 1 Phù thủy, 1 Thợ săn, 1 Cupid, 9 Dân.

### Một ngày trong game
1. **Đêm**: quản trò (giọng đọc tiếng Việt) lần lượt gọi Cupid (đêm 1) → Bảo vệ → Sói → Tiên tri → Phù thủy. Vai đã chết vẫn được "gọi" giả để không ai biết ai còn sống.
2. **Sáng**: nghe tiếng gà gáy, thông báo ai chết (kèm tiếng hét, rung màn hình, nháy đỏ). Thợ săn chết sẽ được bắn một người.
3. **Thảo luận**: mọi người sống nói bằng mic. Chạm vào người nghi ngờ rồi bấm **Tố cáo** → "DUN DUN!" và tờ truy nã dán lên người đó. Đa số bấm "Bỏ phiếu ngay" thì qua bước sau sớm.
4. **Bào chữa**: những người bị tố cáo nhiều nhất (tối đa 3–5) lần lượt được nói, những người khác bị tắt mic.
5. **Bỏ phiếu**: chạm vào người muốn treo cổ (hoặc *Bỏ qua*). Trống dồn, lộ kết quả, treo cổ. Hòa phiếu hoặc bỏ qua nhiều hơn → không ai chết.
6. Quay lại đêm cho đến khi một phe thắng (Dân: hết Sói; Sói: số Sói ≥ số người còn lại; Đôi Cupid khác phe sống sót cuối cùng cũng thắng).

### Ai nghe được ai (server quyết định, không thể gian lận bằng giao diện)
| Giai đoạn | Người sống nói | Người chết |
|---|---|---|
| Sảnh / kết thúc | Mọi người nghe nhau | – |
| Đêm | Chỉ Sói nghe nhau (trong lượt Sói) | Nghe được Sói, nói với nhau |
| Thảo luận / bỏ phiếu | Tất cả người sống | Chỉ nói với người chết |
| Bào chữa | Chỉ người đang bào chữa | – |

Chat chữ 💬 theo cùng luật với voice (ai không có mic vẫn chơi được).

## 4. Chất lượng mic (đọc nếu có người không nghe được nhau)

Voice dùng WebRTC nối thẳng giữa người chơi (mỗi người nối với 17 người khác, mỗi luồng ~28 kbps, tổng ≈ 500 kbps lên).
Hầu hết mạng nhà (wifi) chạy tốt. **4G, mạng công ty, trường học** có thể không nối được nếu thiếu máy chủ TURN. Cách khắc phục:

1. Đăng ký TURN miễn phí (ví dụ https://www.metered.ca/tools/openrelay/ hoặc Cloudflare Calls) để lấy `urls`, `username`, `credential`.
2. Đặt biến môi trường `ICE_SERVERS` (trên Render: Environment → Add) giá trị JSON, ví dụ:
```
[{"urls":"stun:stun.l.google.com:19302"},{"urls":"turn:TÊN-MÁY-CHỦ:443","username":"USER","credential":"PASS"}]
```
3. Deploy lại. Không cần sửa code.

Mẹo: ngồi cùng phòng nhiều người thì tắt *Giọng quản trò* ở các máy trừ một máy (⚙️ Âm thanh), nếu không sẽ nghe vọng.

## 5. Bảng xếp hạng

Điểm theo tháng, lưu ở `data/board.json`: thắng +3 (còn sống đến cuối +4), thua +1; chỉ tính ván từ 6 người (đổi bằng biến `BOARD_MIN`).
Trên Render miễn phí, ổ đĩa bị xoá khi server khởi động lại. Muốn giữ lâu dài: gắn Persistent Disk và đặt `DATA_DIR` trỏ vào đó.
Định danh người chơi dựa vào mã lưu trong trình duyệt nên dễ tạo nhiều tài khoản. Nếu định **trao thưởng thật**, hãy thêm đăng nhập (Google…) và hỏi chuyên gia pháp lý (game có thưởng tiền ở Việt Nam có thể cần giấy phép).

## 6. Biến môi trường

| Biến | Mặc định | Ý nghĩa |
|---|---|---|
| `PORT` | 3000 | Cổng chạy server |
| `MAX_PLAYERS` | 18 | Số người tối đa mỗi phòng |
| `MIN_PLAYERS` | 4 | Số người tối thiểu để chủ phòng bắt đầu |
| `QUICK_MIN` | 6 | Số người để phòng Chơi nhanh bắt đầu đếm ngược |
| `BOARD_MIN` | 6 | Số người tối thiểu để tính điểm xếp hạng |
| `DATA_DIR` | ./data | Thư mục lưu bảng xếp hạng |
| `ICE_SERVERS` | STUN của Google | JSON danh sách STUN/TURN |

## 7. Cấu trúc code (để bạn tự sửa)

```
server.js        HTTP + SSE + API (tạo/vào phòng, chơi nhanh, bảng xếp hạng)
game.js          TOÀN BỘ luật Ma Sói + quản trò + phân kênh voice
board.js         bảng xếp hạng
public/index.html, style.css, app.js   giao diện
public/audio.js  tổng hợp âm thanh (sói hú, giết, tố cáo…) + giọng quản trò
public/voice.js  WebRTC mic
test/sim.js      bot tự chơi nhiều ván để kiểm tra
```
- Đổi âm thanh: sửa các hàm trong `lib` ở `public/audio.js`.
- Đổi luật/số sói/thời gian: `game.js` (`wolfCount`, `defaultSettings`).
- Thêm vai mới: thêm vào `ROLES` (game.js + app.js), bước đêm trong `startNight`/`handle`.

## 8. Gỡ rối

- *Không có mic*: phải dùng HTTPS (hoặc localhost) và cho phép micro; bấm nút 🚫 ở thanh dưới để thử lại.
- *Không nghe quản trò*: trình duyệt cần có giọng tiếng Việt (Chrome/Edge/Safari có sẵn trên Windows, macOS, iOS, Android); nếu không có thì game vẫn chạy với âm thanh và chữ.
- *Mất kết nối giữa ván*: mở lại link, bấm **Quay lại phòng** hoặc nhập lại ID và đúng tên cũ.
