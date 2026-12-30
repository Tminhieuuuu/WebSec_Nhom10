import {
  AlertTriangle,
  Ban,
  FileWarning,
  KeyRound,
  ShieldAlert,
} from "lucide-react";
import { useEffect, useState } from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { api, getApiError } from "../lib/api";
import type { Paginated } from "../types";
import { itemId } from "../types";
import {
  Badge,
  EmptyState,
  ErrorState,
  LoadingState,
  PageHeader,
  Pagination,
} from "../components/Ui";
import { formatDate } from "../lib/format";
import { displayLabel, securityReasonLabel } from "../lib/labels";

interface SecurityEvent {
  _id?: string;
  id?: string;
  createdAt: string;
  type: string;
  severity: "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";
  userId: { name: string; email: string } | null;
  endpoint?: string;
  status: string;
  reason?: string;
}
interface Summary {
  cards: {
    total: number;
    failedLogins: number;
    blockedRequests: number;
    accessDenied: number;
    blockedUploads: number;
  };
  bySeverity: { _id: string; count: number }[];
  byType: { _id: string; count: number }[];
  overTime: { _id: string; count: number }[];
}
export function SecurityCenterPage() {
  const [page, setPage] = useState(1);
  const [events, setEvents] = useState<Paginated<SecurityEvent> | null>(null);
  const [summary, setSummary] = useState<Summary | null>(null);
  const [finished, setFinished] = useState('');
  const [error, setError] = useState("");
  const [severity, setSeverity] = useState("");
  const [attempt, setAttempt] = useState(0);
  const requestKey = JSON.stringify([page, severity, attempt])
  const loading = finished !== requestKey
  useEffect(() => {
    const controller = new AbortController();
    const signal = controller.signal;
    Promise.all([
      api.get<Paginated<SecurityEvent>>("/admin/security/events", {
        params: { page, limit: 20, severity: severity || undefined }, signal,
      }),
      api.get<Summary>("/admin/security/summary", { signal }),
    ]).then(([eventData, summaryData]) => {
      if (signal.aborted) return;
      setEvents(eventData.data);
      setSummary(summaryData.data);
      setError("");
    }).catch(reason => {
      if (!signal.aborted) setError(getApiError(reason, "Không thể tải dữ liệu giám sát bảo mật."));
    }).finally(() => {
      if (!signal.aborted) setFinished(requestKey);
    });
    return () => controller.abort();
  }, [page, severity, attempt, requestKey]);
  if (loading)
    return (
      <>
        <PageHeader
          title="Trung tâm bảo mật"
          description="Dữ liệu thực từ các cơ chế bảo vệ của máy chủ."
        />
        <LoadingState />
      </>
    );
  if (error || !summary || !events)
    return (
      <>
        <PageHeader
          title="Trung tâm bảo mật"
          description="Dữ liệu thực từ các cơ chế bảo vệ của máy chủ."
        />
        <ErrorState
          message={error || "Dữ liệu bảo mật hiện không khả dụng."}
          retry={() => setAttempt(n => n + 1)}
        />
      </>
    );
  const cards = [
    ["Tổng sự kiện", summary.cards.total, ShieldAlert],
    ["Đăng nhập thất bại", summary.cards.failedLogins, KeyRound],
    ["Yêu cầu bị chặn", summary.cards.blockedRequests, Ban],
    ["Từ chối truy cập", summary.cards.accessDenied, AlertTriangle],
    ["Tệp tải lên bị chặn", summary.cards.blockedUploads, FileWarning],
  ] as const;
  return (
    <>
      <PageHeader
        title="Trung tâm bảo mật"
        description="Sự kiện thực từ xác thực, phân quyền, kiểm tra dữ liệu, giới hạn tần suất và kiểm soát tệp."
      />
      <section className="metric-strip">
        {cards.map(([label, value, Icon]) => (
          <article key={label}>
            <Icon size={19} />
            <div>
              <strong>{value}</strong>
              <span>{label}</span>
            </div>
          </article>
        ))}
      </section>
      <div className="chart-grid">
        <section aria-labelledby="events-time-title">
          <header>
            <h2 id="events-time-title">Sự kiện theo thời gian</h2>
            <p>Tổng số sự kiện bảo mật được ghi nhận theo ngày.</p>
          </header>
          <p className="sr-only">
            {summary.overTime.length
              ? summary.overTime
                  .map((point) => `${point._id}: ${point.count}`)
                  .join(", ")
              : "Chưa có lịch sử sự kiện."}
          </p>
          {summary.overTime.length ? (
            <ResponsiveContainer width="100%" height={260}>
              <AreaChart data={summary.overTime}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="_id" />
                <YAxis allowDecimals={false} />
                <Tooltip />
                <Area
                  dot={{ r: 3 }}
                  type="monotone"
                  dataKey="count"
                  name="Số lượng"
                  stroke="#b84238"
                  fill="#f8d9d5"
                  strokeWidth={2}
                />
              </AreaChart>
            </ResponsiveContainer>
          ) : (
            <EmptyState
              title="Chưa có lịch sử sự kiện"
              text="Biểu đồ sẽ hiển thị khi các cơ chế bảo vệ ghi nhận sự kiện."
            />
          )}
        </section>
        <section aria-labelledby="events-severity-title">
          <header>
            <h2 id="events-severity-title">Sự kiện theo mức độ</h2>
            <p>Phân bố mức độ rủi ro vận hành.</p>
          </header>
          <p className="sr-only">
            {summary.bySeverity.length
              ? summary.bySeverity
                  .map((point) => `${point._id}: ${point.count}`)
                  .join(", ")
              : "Chưa có dữ liệu mức độ."}
          </p>
          {summary.bySeverity.length ? (
            <ResponsiveContainer width="100%" height={260}>
              <BarChart data={summary.bySeverity.map((point) => ({ ...point, label: displayLabel(point._id) }))}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="label" />
                <YAxis allowDecimals={false} />
                <Tooltip />
                <Bar dataKey="count" name="Số lượng" fill="#19395f" radius={[5, 5, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <EmptyState
              title="Chưa có dữ liệu mức độ"
              text="Chưa có sự kiện nào được phân loại."
            />
          )}
        </section>
      </div>
      <section className="security-table">
        <header className="section-heading">
          <div>
            <h2>Sự kiện bảo mật</h2>
            <p>Bộ lọc chỉ áp dụng cho danh sách bên dưới. Biểu đồ và số liệu phía trên bao gồm mọi mức độ.</p>
          </div>
          <select
            aria-label="Lọc sự kiện theo mức độ"
            value={severity}
            onChange={(e) => {
              setSeverity(e.target.value);
              setPage(1);
            }}
          >
            <option value="">Tất cả mức độ</option>
            <option value="LOW">Thấp</option>
            <option value="MEDIUM">Trung bình</option>
            <option value="HIGH">Cao</option>
            <option value="CRITICAL">Nghiêm trọng</option>
          </select>
        </header>
        {!events.items.length ? (
          <EmptyState
            title="Không có sự kiện phù hợp"
            text="Hãy thử chọn mức độ khác."
          />
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Thời gian</th>
                  <th>Loại sự kiện</th>
                  <th>Người dùng</th>
                  <th>Đường dẫn API</th>
                  <th>Mức độ</th>
                  <th>Trạng thái</th>
                </tr>
              </thead>
              <tbody>
                {events.items.map((event) => (
                  <tr key={itemId(event)}>
                    <td>{formatDate(event.createdAt)}</td>
                    <td>
                      <strong>{displayLabel(event.type)}</strong>
                      <small>{securityReasonLabel(event.reason)}</small>
                    </td>
                    <td>{event.userId?.name ?? "Ẩn danh"}</td>
                    <td>{event.endpoint ?? "-"}</td>
                    <td>
                      <Badge
                        tone={
                          event.severity === "CRITICAL" ||
                          event.severity === "HIGH"
                            ? "danger"
                            : event.severity === "MEDIUM"
                              ? "warn"
                              : "neutral"
                        }
                      >
                        {displayLabel(event.severity)}
                      </Badge>
                    </td>
                    <td>{displayLabel(event.status)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <Pagination
              page={events.page}
              pages={events.pages}
              setPage={setPage}
            />
          </div>
        )}
      </section>
    </>
  );
}
