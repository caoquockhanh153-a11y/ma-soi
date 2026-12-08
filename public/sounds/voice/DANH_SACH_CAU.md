# Danh sách câu quản trò để thu giọng (Chibi hoặc giọng của bạn)

Thu từng câu thành file mp3, đặt tên đúng như cột "Tên file", bỏ vào thư mục public/sounds/voice/ rồi ghi vào manifest.json.

| Tên file | Câu cần đọc |
|---|---|
| night.mp3 | Trời tối rồi. Cả làng hãy nhắm mắt lại, và im lặng. |
| day.mp3 | Trời đã sáng. Cả làng hãy mở mắt. |
| discuss.mp3 | Cả làng hãy thảo luận. Ai là Ma Sói? Hãy tố cáo kẻ đáng ngờ! |
| vote.mp3 | Đã đến lúc bỏ phiếu. Ai sẽ bị treo cổ hôm nay? |
| result.mp3 | Kết quả bỏ phiếu… |
| peaceful.mp3 | Đêm qua không ai chết. Cả làng bình an. |
| noaccuse.mp3 | Không ai bị tố cáo. Hôm nay làng không treo cổ ai. Màn đêm lại buông xuống… |
| nodeal.mp3 | Làng không đạt được đồng thuận. Không ai bị treo cổ. Màn đêm lại buông xuống… |
| sick.mp3 | Đêm nay bầy Sói đang bị ốm, không thể cắn ai. |
| newwolf.mp3 | Bầy sói có thêm một thành viên mới. |
| alpha.mp3 | Sói đầu đàn đã biến bạn thành Ma Sói! |
| cursed.mp3 | Bạn bị Sói cắn, nhưng lời nguyền đã biến bạn thành Ma Sói! |
| peek.mp3 | Bạn he hé mắt nhưng không nhìn rõ ai. |

Ví dụ manifest.json:
```
{ "night": "night.mp3", "day": "day.mp3" }
```
Câu nào chưa có file thì game tự đọc bằng giọng máy.
