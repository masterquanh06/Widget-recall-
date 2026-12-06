# Bilingual Daily Vocab Widget (Scriptable)

Hiển thị mỗi ngày 1 cặp từ vựng **Nhật (JLPT N3/N2)** + **Anh (TOEIC 800–900+)** trên iOS, tự đổi từ lúc `05:00` giờ địa phương (quay vòng độc lập cho từng mảng `jp` và `en`) và tự dùng cache local khi mất mạng.

## Cài đặt (5 bước)

1. **Đẩy repo lên GitHub**: Tạo repo public và push `vocab.json` lên nhánh `main`.
2. **Lấy link Raw**: Mở `vocab.json` trên GitHub → bấm **Raw** → copy URL dạng `https://raw.githubusercontent.com/<USER>/<REPO>/main/vocab.json`.
3. **Dán script & preview**: Cài app **Scriptable** → bấm `+` → dán `widget.js`, đặt tên (vd. `Daily Vocab`), thay `RAW_JSON_URL` ở dòng 1 → bấm **Play (▶)** để xem trước giao diện **Medium** song ngữ (`JP · N2` | `EN · 900+`).
4. **Deco màn hình chính (Home Screen Medium)**: Chạm giữ màn hình chính → bấm **Sửa / `+`** → chọn **Scriptable** → chọn cỡ **Medium** (2 thẻ Bento tự động thích ứng Light / Dark Mode) → chạm vào widget vừa thêm → chọn script `Daily Vocab`.
5. **Gắn màn hình khóa (Lock Screen)**: Chạm giữ Lock Screen → **Tùy chỉnh** → **Màn hình khóa** → thêm widget chữ nhật **Scriptable** dưới đồng hồ → chạm widget chọn script `Daily Vocab`.

### Mẹo Parameter cho màn hình khóa
Trong mục **Parameter** của widget Lock Screen:
- **Để trống**: chế độ song ngữ siêu gọn (2 dòng JP + 2 dòng EN: `word · meaning` và `reading`).
- **Đặt 2 widget cạnh nhau**: thêm 2 widget chữ nhật **Scriptable**, nhập `jp` cho ô bên trái và `en` cho ô bên phải (không phân biệt hoa/thường) để hiển thị đủ 4 dòng kèm `note` cho từng ngôn ngữ.

## Kiểm thử trên máy

```bash
node --test test.mjs
```

> Lưu ý: `refreshAfterDate` được đặt vào mốc `05:00` kế tiếp, thời điểm làm mới thực tế do iOS WidgetKit điều phối. Có thể thêm từ không đều số lượng vào mảng `jp` và `en` trong `vocab.json` mà không ảnh hưởng vòng lặp của ngôn ngữ còn lại.
