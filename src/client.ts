import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import Anthropic from "@anthropic-ai/sdk";
import * as dotenv from "dotenv";
import { fileURLToPath } from "url";
import * as path from "path";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const serverPath = path.resolve(__dirname, "index.ts");

// Nạp API Key từ file .env
dotenv.config({ path: path.resolve(__dirname, "../.env") });

// Khởi tạo Anthropic SDK
const anthropic = new Anthropic({
    apiKey: process.env.ANTHROPIC_API_KEY,
});

async function runClient() {
    console.log("⏳ Đang khởi động MCP Client và kết nối với Server...");

    // 1. TẠO LUỒNG KẾT NỐI (Transport) TỚI MCP SERVER
    // Lệnh này tương đương với việc gõ 'npx ts-node src/index.ts' chạy ngầm
    const transport = new StdioClientTransport({
        command: "npx",
        args: ["ts-node", serverPath],
    });

    const mcpClient = new Client(
        { name: "traning-dev-mcp-client", version: "1.0.0" },
        { capabilities: {} }
    );

    await mcpClient.connect(transport);
    console.log("✅ Đã kết nối thành công với MCP Server!\n");

    // 2. LẤY DANH SÁCH CÔNG CỤ TỪ SERVER VÀ FORMAT CHO CLAUDE
    const mcpToolsResponse = await mcpClient.listTools();

    const anthropicTools: Anthropic.Tool[] = mcpToolsResponse.tools.map((t) => ({
        name: t.name,
        description: t.description ?? "",
        input_schema: t.inputSchema as Anthropic.Tool.InputSchema,
    }));

    // 3. KHỞI TẠO MẢNG LỊCH SỬ TIN NHẮN (Multi-turn)
    const messages: Anthropic.MessageParam[] = [
        {
            role: "user",
            content: "Bạn hãy kiểm tra thời tiết ở Tokyo và tính giúp tôi 125 * 8 bằng bao nhiêu nhé."
        }
    ];

    console.log(`👤 User: ${messages[0]?.content}`);

    // 4. VÒNG LẶP GIAO TIẾP VỚI CLAUDE (ReAct Loop)
    while (true) {
        console.log("\n Claude đang suy nghĩ...");

        // Gửi yêu cầu lên API của Anthropic
        const response = await anthropic.messages.create({
            model: "claude-haiku-4-5-20251001",
            max_tokens: 1024,
            messages: messages,
            tools: anthropicTools, // Ném danh sách tools lấy từ Server cho Claude
        });

        // Cập nhật câu trả lời của Claude vào mảng lịch sử
        messages.push({ role: "assistant", content: response.content });

        // 5. KIỂM TRA QUYẾT ĐỊNH CỦA CLAUDE
        if (response.stop_reason === "tool_use") {
            // Lọc tất cả các yêu cầu sử dụng tool từ Claude
            const toolUseBlocks = response.content.filter(c => c.type === "tool_use") as Anthropic.ToolUseBlock[];
            const toolResults: Anthropic.ToolResultBlockParam[] = [];

            for (const toolUseBlock of toolUseBlocks) {
                console.log(`\n Claude yêu cầu gọi tool: [${toolUseBlock.name}]`);
                console.log(` Tham số truyền vào:`, JSON.stringify(toolUseBlock.input));

                // 6. GỌI XUỐNG MCP SERVER ĐỂ THỰC THI
                const toolResult = await mcpClient.callTool({
                    name: toolUseBlock.name,
                    arguments: toolUseBlock.input as Record<string, unknown>,
                });

                // Bóc tách text từ kết quả trả về của Server
                const content = toolResult.content as Array<{ type: string; text?: string }> | undefined;
                const firstContent = content?.[0];
                const resultText = firstContent && typeof firstContent === 'object' && 'text' in firstContent
                    ? (firstContent.text ?? "")
                    : JSON.stringify(content);

                console.log(`✅ Kết quả từ MCP Server: ${resultText}`);

                toolResults.push({
                    type: "tool_result",
                    tool_use_id: toolUseBlock.id,
                    content: resultText,
                });
            }

            // 7. GỬI TOÀN BỘ KẾT QUẢ CỦA CÁC TOOL NGƯỢC LẠI CHO CLAUDE
            messages.push({
                role: "user",
                content: toolResults,
            });

        } else {
            // Nếu Claude không gọi tool nữa, in ra kết quả cuối cùng bằng chữ
            const textBlocks = response.content.filter(c => c.type === "text") as Anthropic.TextBlock[];
            const responseText = textBlocks.map(tb => tb.text).join("\n");
            console.log(`\n🤖 Claude trả lời: ${responseText}`);
            break; // Thoát vòng lặp
        }
    }

    // Đóng Server lại cho gọn gàng
    process.exit(0);
}

runClient().catch((error) => {
    console.error("Lỗi:", error);
    process.exit(1);
});