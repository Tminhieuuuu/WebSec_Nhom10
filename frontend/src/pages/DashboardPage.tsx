import { Building2, Check, FileText, LockKeyhole, Upload, UserRound, UsersRound } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useAuth } from '../auth/auth-context'
import { displayLabel } from '../lib/labels'

export function DashboardPage() {
  const { user } = useAuth()
  if (!user) return null
  const steps = [
    ['Danh tính', user.email, Check],
    ['Vai trò', displayLabel(user.role), Check],
    ['Tài nguyên', 'Kiểm tra theo từng yêu cầu', FileText],
    ['Chính sách', 'Quyền sở hữu và quyền được cấp', LockKeyhole],
  ] as const
  return (
    <>
      <section className="page-heading">
        <div>
          <p className="context-label">Không gian làm việc của bạn</p>
          <h1>Xin chào, {user.name.trim().split(/\s+/).at(-1)}.</h1>
          <p>Tiếp tục công việc với tài liệu hoặc tải lên một tệp mới.</p>
        </div>
        <Link className="primary-button" to="/app/documents?upload=1">
          <Upload size={18} />
          Tải tài liệu lên
        </Link>
      </section>
      <div className="dashboard-grid">
        <section className="work-queue">
          <div className="section-heading">
            <div>
              <h2>Công việc tài liệu</h2>
              <p>Mở thư viện để xem tài liệu bạn sở hữu và tài liệu được chia sẻ.</p>
            </div>
          </div>
          <div className="empty-documents">
            <span>
              <FileText size={28} />
            </span>
            <h3>Mở thư viện tài liệu</h3>
            <p>Tìm kiếm, lọc, tải lên, di chuyển và tải xuống tại trang tài liệu.</p>
            <Link className="secondary-button" to="/app/documents">
              Xem tài liệu
            </Link>
          </div>
        </section>
        <aside className="access-panel">
          <div className="section-heading">
            <div>
              <h2>Quy trình cấp quyền</h2>
              <p>Cách hệ thống đưa ra quyết định cho phiên này.</p>
            </div>
          </div>
          <ol className="access-route">
            {steps.map(([name, detail, Icon], i) => (
              <li className={i < 2 ? 'done' : ''} key={name}>
                <span>
                  <Icon size={14} />
                </span>
                <div>
                  <strong>{name}</strong>
                  <small>{detail}</small>
                </div>
              </li>
            ))}
          </ol>
          <p className="access-note">Mọi thao tác được bảo vệ đều được API kiểm tra độc lập.</p>
        </aside>
      </div>
      <section className="scope-strip">
        <div>
          <UserRound size={19} />
          <span>
            <strong>Phạm vi cá nhân</strong>
            <small>Tài liệu và thư mục của bạn</small>
          </span>
        </div>
        <div>
          <UsersRound size={19} />
          <span>
            <strong>Phạm vi chia sẻ</strong>
            <small>Chỉ các quyền được cấp rõ ràng</small>
          </span>
        </div>
        <div>
          <Building2 size={19} />
          <span>
            <strong>Phạm vi phòng ban</strong>
            <small>Kiểm soát theo vai trò và chính sách</small>
          </span>
        </div>
      </section>
    </>
  )
}
