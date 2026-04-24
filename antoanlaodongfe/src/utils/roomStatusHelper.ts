import dayjs from 'dayjs';
import type { ExamRoomResponse } from '@/api/examRoomApi';
import { examRoomStatusLabels } from './vietnameseLabels';

export type StatusColor = 'default' | 'info' | 'warning' | 'success' | 'error' | 'primary';

export function getDynamicRoomStatus(room: ExamRoomResponse): { label: string; color: StatusColor } {
  // 1. Hard overrides
  if (room.status === 'cancelled') {
    return { label: examRoomStatusLabels['cancelled'] || 'Đã huỷ', color: 'error' };
  }

  // 2. Approval phase
  if (room.approval_status === 'pending_review') {
    return { label: 'Chờ duyệt', color: 'warning' };
  }
  if (room.approval_status === 'rejected') {
    return { label: 'Đã huỷ', color: 'error' };
  }

  // 3. Time-based phases
  const now = dayjs();
  const start = dayjs(room.scheduled_start);
  const end = dayjs(room.scheduled_end);

  if (now.isBefore(start)) {
    return { label: 'Đã lên lịch', color: 'info' };
  }
  if (now.isAfter(end)) {
    return { label: 'Đã kết thúc', color: 'success' };
  }
  
  return { label: 'Đang diễn ra', color: 'primary' };
}
