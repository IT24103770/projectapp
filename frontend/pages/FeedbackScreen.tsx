import React, { useCallback, useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  SafeAreaView,
  TouchableOpacity,
  Modal,
  TextInput,
  ActivityIndicator,
  Alert,
  Platform,
  RefreshControl,
} from 'react-native';
import { useTheme } from '../context/ThemeContext';
import Navbar from '../components/Navbar';
import Sidebar from '../components/Sidebar';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { getAllQueues } from '../services/queueService';
import {
  getFeedbacks,
  createFeedback,
  updateFeedback,
  deleteFeedback,
  getFeedbackInsights,
} from '../services/feedbackService';
import { getCurrentUser } from '../services/authService';

type UserInfo = { id?: string; role?: string; username?: string } | null;

type FeedbackItem = {
  _id: string;
  rating: number;
  comment?: string;
  serviceName?: string;
  createdAt: string;
  queue?: { _id: string; name: string };
  author?: { _id: string; username: string };
};

type InsightsData = {
  totalReviews: number;
  overallAverageRating?: number;
  perQueue: { queueId: string; queueName: string; averageRating: number; reviewCount: number }[];
  bestPerforming: { queueName: string; averageRating: number; reviewCount: number } | null;
  worstQueue: { queueName: string; averageRating: number; reviewCount: number } | null;
  highlights: string[];
};

const StarRow = ({
  value,
  onChange,
  size = 28,
  color,
}: {
  value: number;
  onChange?: (n: number) => void;
  size?: number;
  color: string;
}) => (
  <View style={styles.starRow}>
    {[1, 2, 3, 4, 5].map((n) => (
      <TouchableOpacity
        key={n}
        onPress={() => onChange?.(n)}
        disabled={!onChange}
        hitSlop={{ top: 8, bottom: 8, left: 4, right: 4 }}
      >
        <MaterialCommunityIcons
          name={n <= value ? 'star' : 'star-outline'}
          size={size}
          color={n <= value ? '#FBBF24' : color}
        />
      </TouchableOpacity>
    ))}
  </View>
);

const FeedbackScreen = () => {
  const { theme } = useTheme();
  const [user, setUser] = useState<UserInfo>(null);
  const [queues, setQueues] = useState<any[]>([]);
  const [items, setItems] = useState<FeedbackItem[]>([]);
  const [insights, setInsights] = useState<InsightsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [filterQueueId, setFilterQueueId] = useState<string | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<FeedbackItem | null>(null);
  const [formQueueId, setFormQueueId] = useState('');
  const [formRating, setFormRating] = useState(5);
  const [formComment, setFormComment] = useState('');
  const [submitError, setSubmitError] = useState('');

  const isAdmin = user?.role === 'admin';

  const load = useCallback(async () => {
    try {
      const u = await getCurrentUser();
      setUser(u);
      const queueRes = await getAllQueues();
      const qList = queueRes.data?.data ?? queueRes.data ?? queueRes;
      setQueues(Array.isArray(qList) ? qList : []);

      const fbRes = await getFeedbacks(filterQueueId || undefined);
      const list = fbRes.data ?? fbRes;
      setItems(Array.isArray(list) ? list : []);

      if (u?.role === 'admin') {
        try {
          const ins = await getFeedbackInsights();
          setInsights(ins.data ?? ins);
        } catch {
          setInsights(null);
        }
      } else {
        setInsights(null);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [filterQueueId]);

  useEffect(() => {
    setLoading(true);
    load();
  }, [load]);

  const onRefresh = () => {
    setRefreshing(true);
    load();
  };

  const openCreate = () => {
    if (!queues.length) {
      if (Platform.OS === 'web') {
        window.alert('Create a queue from the Home tab first (Add a queue), then add feedback.');
      } else {
        Alert.alert('No queues yet', 'Create a queue from the Home tab first, then add feedback.');
      }
      return;
    }
    setEditing(null);
    setFormQueueId(queues[0]?._id ?? '');
    setFormRating(5);
    setFormComment('');
    setSubmitError('');
    setModalOpen(true);
  };

  const openEdit = (f: FeedbackItem) => {
    setEditing(f);
    setFormQueueId(f.queue?._id ?? '');
    setFormRating(f.rating);
    setFormComment(f.comment ?? '');
    setSubmitError('');
    setModalOpen(true);
  };

  const handleSubmit = async () => {
    if (!formQueueId) {
      setSubmitError('Select a queue (service)');
      return;
    }
    try {
      if (editing) {
        await updateFeedback(editing._id, {
          queue: formQueueId,
          rating: formRating,
          comment: formComment,
        });
      } else {
        await createFeedback({
          queue: formQueueId,
          rating: formRating,
          comment: formComment,
        });
      }
      setModalOpen(false);
      load();
    } catch (err: any) {
      const body = err.response?.data;
      const msg =
        (typeof body?.message === 'string' && body.message) ||
        (body?.success === false && typeof body?.message === 'string' && body.message) ||
        err.message ||
        'Could not save feedback';
      setSubmitError(msg);
    }
  };

  const handleDelete = (f: FeedbackItem) => {
    const run = async () => {
      try {
        await deleteFeedback(f._id);
        load();
      } catch (err: any) {
        const msg = err.response?.data?.message || 'Delete failed';
        if (Platform.OS === 'web') window.alert(msg);
        else Alert.alert('Error', msg);
      }
    };
    if (Platform.OS === 'web') {
      if (window.confirm('Delete this feedback?')) run();
    } else {
      Alert.alert('Delete', 'Remove this feedback?', [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Delete', style: 'destructive', onPress: run },
      ]);
    }
  };

  const canEdit = (f: FeedbackItem) =>
    isAdmin ||
    (!!user?.id && String(f.author?._id ?? '') === String(user.id));

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: theme.colors.background }]}>
      <View style={styles.layout}>
        {Platform.OS === 'web' && <Sidebar />}
        <View style={styles.main}>
          {Platform.OS !== 'web' && <Navbar />}
          <ScrollView
            contentContainerStyle={styles.content}
            refreshControl={
              <RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[theme.colors.iconWrapBg]} />
            }
          >
            <View style={styles.header}>
              <Text style={[styles.title, { color: theme.colors.text }]}>Feedback & reviews</Text>
              <Text style={[styles.sub, { color: theme.colors.subText }]}>
                Rate your experience and tie feedback to a queue (service). Admins see automatic insights.
              </Text>
            </View>

            {loading ? (
              <ActivityIndicator size="large" color={theme.colors.iconWrapBg} style={{ marginVertical: 24 }} />
            ) : (
              <>
                {isAdmin && insights && insights.totalReviews > 0 && (
                  <View style={[styles.insightsWrap, { backgroundColor: theme.colors.card }]}>
                    <View style={styles.insightsHeader}>
                      <MaterialCommunityIcons name="chart-box-outline" size={22} color={theme.colors.iconWrapBg} />
                      <Text style={[styles.insightsTitle, { color: theme.colors.text }]}>Auto insights</Text>
                    </View>
                    <View style={styles.insightCards}>
                      <View style={[styles.insightCard, { borderColor: theme.colors.headerBorder }]}>
                        <Text style={[styles.insightLabel, { color: theme.colors.subText }]}>Best performing service</Text>
                        <Text style={[styles.insightValue, { color: theme.colors.text }]} numberOfLines={2}>
                          {insights.bestPerforming
                            ? `${insights.bestPerforming.queueName} · ${insights.bestPerforming.averageRating}★`
                            : '—'}
                        </Text>
                        <Text style={[styles.insightMeta, { color: theme.colors.subText }]}>
                          {insights.bestPerforming
                            ? `${insights.bestPerforming.reviewCount} review(s)`
                            : ''}
                        </Text>
                      </View>
                      <View style={[styles.insightCard, { borderColor: theme.colors.headerBorder }]}>
                        <Text style={[styles.insightLabel, { color: theme.colors.subText }]}>Needs attention</Text>
                        <Text style={[styles.insightValue, { color: theme.colors.text }]} numberOfLines={2}>
                          {insights.worstQueue
                            ? `${insights.worstQueue.queueName} · ${insights.worstQueue.averageRating}★`
                            : insights.perQueue?.length <= 1
                              ? 'Add reviews for more queues to compare'
                              : '—'}
                        </Text>
                        <Text style={[styles.insightMeta, { color: theme.colors.subText }]}>
                          {insights.worstQueue ? `${insights.worstQueue.reviewCount} review(s)` : ''}
                        </Text>
                      </View>
                    </View>
                    {insights.highlights?.map((line, i) => (
                      <View key={i} style={styles.highlightRow}>
                        <MaterialCommunityIcons name="lightbulb-on-outline" size={18} color="#FBBF24" />
                        <Text style={[styles.highlightText, { color: theme.colors.subText }]}>{line}</Text>
                      </View>
                    ))}
                    <Text style={[styles.perQueueTitle, { color: theme.colors.text }]}>Average rating per queue</Text>
                    {insights.perQueue?.map((row) => (
                      <View key={String(row.queueId)} style={styles.perQueueRow}>
                        <Text style={[styles.perQueueName, { color: theme.colors.text }]}>{row.queueName}</Text>
                        <Text style={[styles.perQueueStat, { color: theme.colors.iconWrapBg }]}>
                          {row.averageRating}★ · {row.reviewCount} reviews
                        </Text>
                      </View>
                    ))}
                  </View>
                )}

                {isAdmin && insights && insights.totalReviews === 0 && (
                  <View style={[styles.emptyInsights, { backgroundColor: theme.colors.card }]}>
                    <MaterialCommunityIcons name="chart-timeline-variant" size={36} color={theme.colors.subText} />
                    <Text style={{ color: theme.colors.subText, marginTop: 8, textAlign: 'center' }}>
                      Insights appear once patients submit feedback.
                    </Text>
                  </View>
                )}

                <View style={styles.toolbar}>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
                    <TouchableOpacity
                      onPress={() => setFilterQueueId(null)}
                      style={[
                        styles.chip,
                        { borderColor: theme.colors.headerBorder, backgroundColor: filterQueueId ? 'transparent' : theme.colors.iconWrapBg + '33' },
                      ]}
                    >
                      <Text style={{ color: theme.colors.text, fontWeight: filterQueueId ? '500' : '700' }}>All queues</Text>
                    </TouchableOpacity>
                    {queues.map((q: any) => (
                      <TouchableOpacity
                        key={q._id}
                        onPress={() => setFilterQueueId(q._id)}
                        style={[
                          styles.chip,
                          {
                            borderColor: theme.colors.headerBorder,
                            backgroundColor: filterQueueId === q._id ? theme.colors.iconWrapBg + '33' : 'transparent',
                          },
                        ]}
                      >
                        <Text style={{ color: theme.colors.text, fontWeight: filterQueueId === q._id ? '700' : '500' }}>{q.name}</Text>
                      </TouchableOpacity>
                    ))}
                  </ScrollView>
                  <TouchableOpacity style={[styles.addBtn, { backgroundColor: theme.colors.iconWrapBg }]} onPress={openCreate}>
                    <MaterialCommunityIcons name="plus" size={22} color="#fff" />
                    <Text style={styles.addBtnText}>Add feedback</Text>
                  </TouchableOpacity>
                </View>

                {items.length === 0 ? (
                  <Text style={{ color: theme.colors.subText, marginTop: 16 }}>No feedback yet for this filter.</Text>
                ) : (
                  items.map((f) => (
                    <View key={f._id} style={[styles.card, { backgroundColor: theme.colors.card }]}>
                      <View style={styles.cardTop}>
                        <View style={{ flex: 1 }}>
                          <Text style={[styles.cardTitle, { color: theme.colors.text }]}>
                            {f.queue?.name || f.serviceName || 'Service'}
                          </Text>
                          <Text style={[styles.cardMeta, { color: theme.colors.subText }]}>
                            {f.author?.username ? `${f.author.username} · ` : ''}
                            {new Date(f.createdAt).toLocaleString()}
                          </Text>
                        </View>
                        <StarRow value={f.rating} color={theme.colors.subText} />
                      </View>
                      {f.comment ? (
                        <Text style={[styles.comment, { color: theme.colors.text }]}>{f.comment}</Text>
                      ) : null}
                      {canEdit(f) && (
                        <View style={styles.cardActions}>
                          <TouchableOpacity onPress={() => openEdit(f)} style={styles.iconBtn}>
                            <MaterialCommunityIcons name="pencil-outline" size={22} color={theme.colors.iconWrapBg} />
                          </TouchableOpacity>
                          <TouchableOpacity onPress={() => handleDelete(f)} style={styles.iconBtn}>
                            <MaterialCommunityIcons name="trash-can-outline" size={22} color="#EF4444" />
                          </TouchableOpacity>
                        </View>
                      )}
                    </View>
                  ))
                )}
              </>
            )}
          </ScrollView>
        </View>
      </View>

      <Modal visible={modalOpen} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={[styles.modalBox, { backgroundColor: theme.colors.card }]}>
            <Text style={[styles.modalTitle, { color: theme.colors.text }]}>
              {editing ? 'Update feedback' : 'New feedback'}
            </Text>
            {submitError ? (
              <Text style={styles.errorText}>{submitError}</Text>
            ) : null}
            <Text style={[styles.fieldLabel, { color: theme.colors.subText }]}>Queue / service</Text>
            <ScrollView style={styles.queuePick} nestedScrollEnabled keyboardShouldPersistTaps="handled">
              {queues.map((q: any) => (
                <TouchableOpacity
                  key={q._id}
                  onPress={() => setFormQueueId(q._id)}
                  style={[
                    styles.queueOption,
                    {
                      borderColor: formQueueId === q._id ? theme.colors.iconWrapBg : theme.colors.headerBorder,
                      backgroundColor: formQueueId === q._id ? theme.colors.iconWrapBg + '22' : 'transparent',
                    },
                  ]}
                >
                  <Text style={{ color: theme.colors.text, fontWeight: formQueueId === q._id ? '700' : '500' }}>{q.name}</Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
            <Text style={[styles.fieldLabel, { color: theme.colors.subText }]}>Rating</Text>
            <StarRow value={formRating} onChange={setFormRating} color={theme.colors.subText} />
            <Text style={[styles.fieldLabel, { color: theme.colors.subText }]}>Comment (optional)</Text>
            <TextInput
              style={[styles.input, { color: theme.colors.text, borderColor: theme.colors.headerBorder }]}
              placeholder="How was your visit?"
              placeholderTextColor={theme.colors.subText}
              multiline
              value={formComment}
              onChangeText={setFormComment}
            />
            <View style={styles.modalActions}>
              <TouchableOpacity onPress={() => setModalOpen(false)} style={styles.cancelBtn}>
                <Text style={{ color: theme.colors.subText }}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={handleSubmit} style={[styles.saveBtn, { backgroundColor: theme.colors.iconWrapBg }]}>
                <Text style={styles.saveBtnText}>{editing ? 'Update' : 'Submit'}</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  layout: { flex: 1, flexDirection: 'row' },
  main: { flex: 1 },
  content: { padding: 20, paddingBottom: 40, maxWidth: 900, alignSelf: 'center', width: '100%' },
  header: { marginBottom: 20 },
  title: { fontSize: 26, fontWeight: 'bold' },
  sub: { marginTop: 8, fontSize: 15, lineHeight: 22 },
  insightsWrap: {
    padding: 18,
    borderRadius: 16,
    marginBottom: 20,
    ...Platform.select({
      web: { boxShadow: '0 4px 16px rgba(0,0,0,0.06)' },
      default: {},
    }),
  },
  insightsHeader: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 14 },
  insightsTitle: { fontSize: 18, fontWeight: '700' },
  insightCards: { flexDirection: 'row', gap: 12, flexWrap: 'wrap' },
  insightCard: {
    flex: 1,
    minWidth: 140,
    padding: 14,
    borderRadius: 12,
    borderWidth: 1,
  },
  insightLabel: { fontSize: 12, marginBottom: 6 },
  insightValue: { fontSize: 16, fontWeight: '700' },
  insightMeta: { fontSize: 12, marginTop: 4 },
  highlightRow: { flexDirection: 'row', gap: 10, marginTop: 14, alignItems: 'flex-start' },
  highlightText: { flex: 1, fontSize: 14, lineHeight: 20 },
  perQueueTitle: { fontSize: 16, fontWeight: '700', marginTop: 18, marginBottom: 8 },
  perQueueRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: 'rgba(128,128,128,0.3)',
  },
  perQueueName: { flex: 1, fontSize: 14 },
  perQueueStat: { fontSize: 14, fontWeight: '600' },
  emptyInsights: {
    padding: 24,
    borderRadius: 16,
    alignItems: 'center',
    marginBottom: 16,
  },
  toolbar: { marginBottom: 16, gap: 12 },
  chips: { gap: 8, paddingVertical: 4 },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1,
    marginRight: 8,
  },
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 12,
    borderRadius: 12,
  },
  addBtnText: { color: '#fff', fontWeight: '700', fontSize: 16 },
  card: {
    padding: 16,
    borderRadius: 14,
    marginBottom: 12,
    ...Platform.select({
      web: { boxShadow: '0 2px 10px rgba(0,0,0,0.05)' },
      default: {},
    }),
  },
  cardTop: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between' },
  cardTitle: { fontSize: 17, fontWeight: '700' },
  cardMeta: { fontSize: 12, marginTop: 4 },
  comment: { marginTop: 12, fontSize: 15, lineHeight: 22 },
  cardActions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 8, marginTop: 12 },
  iconBtn: { padding: 8 },
  starRow: { flexDirection: 'row', gap: 2 },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    padding: 20,
  },
  modalBox: { borderRadius: 16, padding: 20, maxHeight: '90%' },
  modalTitle: { fontSize: 20, fontWeight: '700', marginBottom: 12 },
  errorText: { color: '#EF4444', marginBottom: 10, fontSize: 14 },
  fieldLabel: { fontSize: 13, marginBottom: 6, marginTop: 8 },
  queuePick: { maxHeight: 140, marginBottom: 8 },
  queueOption: {
    padding: 12,
    borderRadius: 10,
    borderWidth: 1,
    marginBottom: 8,
  },
  input: {
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
    minHeight: 90,
    textAlignVertical: 'top',
  },
  modalActions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 16, marginTop: 16 },
  cancelBtn: { paddingVertical: 12, paddingHorizontal: 8 },
  saveBtn: { paddingVertical: 12, paddingHorizontal: 20, borderRadius: 12 },
  saveBtnText: { color: '#fff', fontWeight: '700' },
});

export default FeedbackScreen;
