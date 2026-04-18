import apiClient from './client';
import type { ExamPeriodStatus } from '@/types/enums';

export interface PracticalCriterion {
  code: string;
  title: string;
  description?: string;
  max_score: number;
  weight: number;
}

export interface PracticalExam {
  id: string;
  name: string;
  description: string | null;
  occupation: string;
  skill_level: number;
  criteria: PracticalCriterion[];
  passing_score: number;
  department_id: string | null;
  exam_period_id: string | null;
  occupation_id: string | null;
  certificate_type_id: string | null;
  scheduled_start: string | null;
  scheduled_end: string | null;
  location: string | null;
  status: ExamPeriodStatus;
  created_by: string;
  created_at: string;
  updated_at: string;
}

export interface PracticalExamCreate {
  name: string;
  description?: string;
  occupation: string;
  skill_level: number;
  criteria: PracticalCriterion[];
  passing_score?: number;
  department_id?: string;
  exam_period_id?: string;
  occupation_id?: string;
  certificate_type_id?: string;
  scheduled_start?: string;
  scheduled_end?: string;
  location?: string;
  start_date?: string;
  end_date?: string;
  certificate_type?: string;
}

export interface CriterionScore {
  code: string;
  score: number;
  note?: string;
}

export interface PracticalSubmission {
  id: string;
  practical_exam_id: string;
  user_id: string;
  employee_id: string;
  full_name: string;
  scores: CriterionScore[];
  total_score: number;
  is_passed: boolean;
  overall_note: string | null;
  media_urls: string[];
  graded_at: string | null;
  graded_by: string | null;
  created_at: string;
}

export const practicalExamApi = {
  list: (params: { occupation?: string; skill_level?: number } = {}) =>
    apiClient.get<PracticalExam[]>('/practical-exams', { params }).then((r) => r.data),

  get: (id: string) =>
    apiClient.get<PracticalExam>(`/practical-exams/${id}`).then((r) => r.data),

  create: (data: PracticalExamCreate) =>
    apiClient.post<PracticalExam>('/practical-exams', data).then((r) => r.data),

  update: (id: string, data: Partial<PracticalExamCreate & { status: ExamPeriodStatus }>) =>
    apiClient.put<PracticalExam>(`/practical-exams/${id}`, data).then((r) => r.data),

  delete: (id: string) =>
    apiClient.delete(`/practical-exams/${id}`).then((r) => r.data),

  grade: (examId: string, data: { user_id: string; scores: CriterionScore[]; overall_note?: string; media_urls?: string[] }) =>
    apiClient.post<PracticalSubmission>(`/practical-exams/${examId}/grade`, data).then((r) => r.data),

  submissions: (examId: string) =>
    apiClient.get<PracticalSubmission[]>(`/practical-exams/${examId}/submissions`).then((r) => r.data),

  mySubmissions: () =>
    apiClient.get<PracticalSubmission[]>('/practical-exams/submissions/my').then((r) => r.data),
};
