import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import {
    CallToolRequestSchema,
    ListToolsRequestSchema,
    ErrorCode,
    McpError,
} from "@modelcontextprotocol/sdk/types.js";

// 1. LIFECYCLE: Khởi tạo Server
const server = new Server(
    {
        name: "training-dev-mcp-server",
        version: "1.0.0",
    },
    {
        capabilities: {
            tools: {}, // Khai báo rằng Server này hỗ trợ Tools
        },
    }
);

// 2. TOOL SCHEMAS: Cung cấp danh sách công cụ cho AI
server.setRequestHandler(ListToolsRequestSchema, async () => {
    return {
        tools: [
            {
                name: "calculate_math",
                description: "Thực hiện phép tính toán học cơ bản giữa 2 số.",
                inputSchema: {
                    type: "object",
                    properties: {
                        a: { type: "number", description: "Số thứ nhất" },
                        b: { type: "number", description: "Số thứ hai" },
                        operation: {
                            type: "string",
                            enum: ["add", "subtract", "multiply", "divide"],
                            description: "Phép tính cần thực hiện",
                        },
                    },
                    required: ["a", "b", "operation"],
                },
            },
            {
                name: "get_weather",
                description: "Lấy thời tiết của một thành phố cụ thể.",
                inputSchema: {
                    type: "object",
                    properties: {
                        city: { type: "string", description: "Tên thành phố (ví dụ: Hanoi, Tokyo)" },
                    },
                    required: ["city"],
                },
            },
        ],
    };
});

// 3 & 4. HANDLER & ERROR HANDLING: Thực thi công cụ khi AI gọi
server.setRequestHandler(CallToolRequestSchema, async (request) => {
    const toolName = request.params.name;
    const args = request.params.arguments;

    // Xử lý tool: calculate_math
    if (toolName === "calculate_math") {
        // Xác thực đầu vào cơ bản
        if (!args || typeof args.a !== "number" || typeof args.b !== "number" || typeof args.operation !== "string") {
            throw new McpError(ErrorCode.InvalidParams, "Tham số đầu vào cho calculate_math không hợp lệ.");
        }

        let result = 0;
        switch (args.operation) {
            case "add": result = args.a + args.b; break;
            case "subtract": result = args.a - args.b; break;
            case "multiply": result = args.a * args.b; break;
            case "divide":
                if (args.b === 0) {
                    // Báo lỗi chia cho 0 thay vì làm crash server
                    throw new McpError(ErrorCode.InvalidParams, "Không thể chia cho 0.");
                }
                result = args.a / args.b;
                break;
            default:
                throw new McpError(ErrorCode.InvalidParams, `Phép tính ${args.operation} không được hỗ trợ.`);
        }

        return {
            content: [{ type: "text", text: `Kết quả phép tính là: ${result}` }],
        };
    }

    // Xử lý tool: get_weather
    if (toolName === "get_weather") {
        if (!args || typeof args.city !== "string") {
            throw new McpError(ErrorCode.InvalidParams, "Thiếu tham số city.");
        }

        // Giả lập database thời tiết
        const mockWeather: Record<string, string> = {
            "Hanoi": "30°C, Nắng nhẹ",
            "Tokyo": "20°C, Có mưa",
        };

        const weather = mockWeather[args.city];
        if (!weather) {
            // Ví dụ về việc trả về thông báo an toàn thay vì bắn ra Lỗi hệ thống
            return {
                content: [{ type: "text", text: `Xin lỗi, không tìm thấy dữ liệu thời tiết cho thành phố ${args.city}.` }],
            };
        }

        return {
            content: [{ type: "text", text: `Thời tiết tại ${args.city} hiện tại là: ${weather}` }],
        };
    }

    // Nếu AI gọi một tên tool không tồn tại
    throw new McpError(ErrorCode.MethodNotFound, `Tool không tồn tại: ${toolName}`);
});

// 1. LIFECYCLE: Khởi động Transport và kết nối
async function runServer() {
    const transport = new StdioServerTransport();
    await server.connect(transport);

    // Dùng console.error để ghi log vì console.log sẽ bị in ra Stdout (làm nhiễu luồng JSON-RPC của MCP)
    console.error("🚀 Traning Dev AI MCP Server đang chạy...");
}

runServer().catch((error) => {
    console.error("Lỗi Fatal khi khởi chạy Server:", error);
    process.exit(1);
});