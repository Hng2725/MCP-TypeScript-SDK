# Model Context Protocol (MCP) TypeScript SDK Demo

Thư viện `@modelcontextprotocol/sdk` giúp chia các tool ra thành các server độc lập. Nó tự động bọc Tool của bạn lại bằng chuẩn JSON-RPC. Nhờ vậy, bây giờ không chỉ con Chatbot của bạn dùng được Tool đó, mà bạn có thể cắm nó vào Claude Desktop, Cursor IDE, hay bất kỳ AI nào hỗ trợ chuẩn MCP.

---

## Hướng dẫn cài đặt & Chạy dự án

### 1. Cài đặt các thư viện phụ thuộc
Mở terminal tại thư mục gốc của dự án và chạy lệnh sau:
```bash
npm install
```

### 2. Thiết lập biến môi trường
Tạo file `.env` tại thư mục gốc của dự án (nếu chưa có) và điền API Key của Anthropic:
```env
ANTHROPIC_API_KEY="your-api-key-here"
```

### 3. Chạy Client & Gọi Tools qua Claude
Để khởi động MCP Client, kết nối trực tiếp đến MCP Server, và thực hiện truy vấn đa bước (multi-turn ReAct loop) bằng Claude, hãy chạy lệnh sau:
```bash
npx tsx src/client.ts
```
*By Hng2725*
