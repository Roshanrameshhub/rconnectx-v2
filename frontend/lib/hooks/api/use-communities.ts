'use client'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { communitiesAPI } from '@/services/api'
import type { ApiCommunity, ApiDiscussion, ApiDiscussionComment } from '@/lib/types/api'

function toggleDiscussionLike(discussion: ApiDiscussion): ApiDiscussion {
  const liked = !discussion.liked
  const delta = liked ? 1 : -1
  return {
    ...discussion,
    liked,
    likes_count: Math.max(0, (discussion.likes_count ?? 0) + delta),
  }
}

function incrementDiscussionShares(discussion: ApiDiscussion): ApiDiscussion {
  return {
    ...discussion,
    shares_count: (discussion.shares_count ?? 0) + 1,
  }
}

function patchDiscussionInList(list: ApiDiscussion[] | undefined, discussionId: string, patch: (d: ApiDiscussion) => ApiDiscussion) {
  if (!list) return list
  return list.map((d) => (d.id === discussionId ? patch(d) : d))
}

function patchCommunityDiscussions(
  data:
    | {
        discussions: ApiDiscussion[]
        pinned: ApiDiscussion[]
        trending: ApiDiscussion[]
        recent: ApiDiscussion[]
      }
    | undefined,
  discussionId: string,
  patch: (d: ApiDiscussion) => ApiDiscussion
) {
  if (!data) return data
  return {
    discussions: patchDiscussionInList(data.discussions, discussionId, patch) ?? [],
    pinned: patchDiscussionInList(data.pinned, discussionId, patch) ?? [],
    trending: patchDiscussionInList(data.trending, discussionId, patch) ?? [],
    recent: patchDiscussionInList(data.recent, discussionId, patch) ?? [],
  }
}

export function useCommunities() {
  return useQuery({
    queryKey: ['communities'] as const,
    queryFn: async () => {
      const { data } = await communitiesAPI.getAll()
      return (data.communities ?? []) as ApiCommunity[]
    },
  })
}

export function useCommunity(id: string) {
  return useQuery({
    queryKey: ['communities', id] as const,
    queryFn: async () => {
      const { data } = await communitiesAPI.get(id)
      return (data.community ?? data) as ApiCommunity
    },
    enabled: Boolean(id),
  })
}

export function useDiscussions(communityId: string, sort = 'recent', enabled = true) {
  return useQuery({
    queryKey: ['communities', communityId, 'discussions', sort] as const,
    queryFn: async () => {
      const { data } = await communitiesAPI.getDiscussions(communityId, sort)
      return {
        discussions: (data.discussions ?? []) as ApiDiscussion[],
        pinned: (data.pinned ?? []) as ApiDiscussion[],
        trending: (data.trending ?? []) as ApiDiscussion[],
        recent: (data.recent ?? []) as ApiDiscussion[],
      }
    },
    enabled: Boolean(communityId) && enabled,
  })
}

export function useDiscussion(id: string) {
  return useQuery({
    queryKey: ['discussions', id] as const,
    queryFn: async () => {
      const { data } = await communitiesAPI.getDiscussion(id)
      return (data.discussion ?? data) as ApiDiscussion
    },
    enabled: Boolean(id),
  })
}

export function useDiscussionComments(discussionId: string, sort = 'recent') {
  return useQuery({
    queryKey: ['discussions', discussionId, 'comments', sort] as const,
    queryFn: async () => {
      const { data } = await communitiesAPI.getDiscussionComments(discussionId, sort)
      return (data.comments ?? []) as ApiDiscussionComment[]
    },
    enabled: Boolean(discussionId),
  })
}

export function useJoinCommunity() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (communityId: string) => communitiesAPI.join(communityId),
    onSuccess: (_data, communityId) => {
      qc.invalidateQueries({ queryKey: ['communities'] })
      qc.invalidateQueries({ queryKey: ['communities', communityId] })
    },
  })
}

export function useLeaveCommunity() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (communityId: string) => communitiesAPI.leave(communityId),
    onSuccess: (_data, communityId) => {
      qc.invalidateQueries({ queryKey: ['communities'] })
      qc.invalidateQueries({ queryKey: ['communities', communityId] })
      qc.removeQueries({ queryKey: ['communities', communityId, 'discussions'] })
    },
  })
}

export function useCreateDiscussion(communityId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (payload: { title: string; content: string }) =>
      communitiesAPI.createDiscussion(communityId, payload),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['communities', communityId, 'discussions'] })
      qc.invalidateQueries({ queryKey: ['communities', communityId] })
      qc.invalidateQueries({ queryKey: ['community-feed'] })
    },
  })
}

export function useCreateCommunity() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (payload: { name: string; description?: string; tags?: string[] }) =>
      communitiesAPI.create(payload),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['communities'] })
    },
  })
}

export function useLikeDiscussion() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (discussionId: string) => communitiesAPI.likeDiscussion(discussionId),
    onMutate: async (discussionId) => {
      await qc.cancelQueries({ queryKey: ['discussions', discussionId] })
      await qc.cancelQueries({ queryKey: ['community-feed'] })

      const previousDiscussion = qc.getQueryData<ApiDiscussion>(['discussions', discussionId])
      qc.setQueryData<ApiDiscussion>(['discussions', discussionId], (current) =>
        current ? toggleDiscussionLike(current) : current
      )

      qc.setQueriesData<ApiDiscussion[]>({ queryKey: ['community-feed'] }, (current) =>
        patchDiscussionInList(current, discussionId, toggleDiscussionLike)
      )

      qc.setQueriesData(
        {
          predicate: (query) =>
            query.queryKey[0] === 'communities' && query.queryKey[2] === 'discussions',
        },
        (current: ReturnType<typeof patchCommunityDiscussions>) => {
          if (!current || typeof current !== 'object' || !('discussions' in current)) return current
          return patchCommunityDiscussions(current, discussionId, toggleDiscussionLike)
        }
      )

      return { previousDiscussion }
    },
    onError: (_err, discussionId, context) => {
      if (context?.previousDiscussion) {
        qc.setQueryData(['discussions', discussionId], context.previousDiscussion)
      }
      qc.invalidateQueries({ queryKey: ['community-feed'] })
      qc.invalidateQueries({ queryKey: ['communities'] })
    },
    onSettled: (_data, _err, discussionId) => {
      qc.invalidateQueries({ queryKey: ['discussions', discussionId] })
      qc.invalidateQueries({ queryKey: ['community-feed'] })
      qc.invalidateQueries({ queryKey: ['communities'] })
    },
  })
}

export function useShareDiscussion() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (discussionId: string) => communitiesAPI.shareDiscussion(discussionId),
    onMutate: async (discussionId) => {
      await qc.cancelQueries({ queryKey: ['discussions', discussionId] })

      qc.setQueryData<ApiDiscussion>(['discussions', discussionId], (current) =>
        current ? incrementDiscussionShares(current) : current
      )

      qc.setQueriesData<ApiDiscussion[]>({ queryKey: ['community-feed'] }, (current) =>
        patchDiscussionInList(current, discussionId, incrementDiscussionShares)
      )

      qc.setQueriesData(
        {
          predicate: (query) =>
            query.queryKey[0] === 'communities' && query.queryKey[2] === 'discussions',
        },
        (current: ReturnType<typeof patchCommunityDiscussions>) => {
          if (!current || typeof current !== 'object' || !('discussions' in current)) return current
          return patchCommunityDiscussions(current, discussionId, incrementDiscussionShares)
        }
      )
    },
    onSettled: (_data, _err, discussionId) => {
      qc.invalidateQueries({ queryKey: ['discussions', discussionId] })
      qc.invalidateQueries({ queryKey: ['community-feed'] })
      qc.invalidateQueries({ queryKey: ['communities'] })
    },
  })
}

export function useCommentOnDiscussion(discussionId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (content: string) => communitiesAPI.commentOnDiscussion(discussionId, content),
    onMutate: async (content) => {
      await qc.cancelQueries({ queryKey: ['discussions', discussionId, 'comments'] })

      const previousComments = qc.getQueryData<ApiDiscussionComment[]>([
        'discussions',
        discussionId,
        'comments',
        'recent',
      ])

      const optimisticComment: ApiDiscussionComment = {
        id: `temp-${Date.now()}`,
        content,
        created_at: new Date().toISOString(),
        author: {
          id: 'me',
          name: 'You',
          role: 'user',
        },
        replies_count: 0,
      }

      qc.setQueriesData<ApiDiscussionComment[]>(
        { queryKey: ['discussions', discussionId, 'comments'] },
        (current) => [optimisticComment, ...(current ?? [])]
      )

      qc.setQueryData<ApiDiscussion>(['discussions', discussionId], (current) =>
        current
          ? { ...current, comments_count: (current.comments_count ?? 0) + 1 }
          : current
      )

      return { previousComments }
    },
    onError: (_err, _content, context) => {
      if (context?.previousComments) {
        qc.setQueryData(['discussions', discussionId, 'comments', 'recent'], context.previousComments)
      }
      qc.invalidateQueries({ queryKey: ['discussions', discussionId, 'comments'] })
    },
    onSettled: () => {
      qc.invalidateQueries({ queryKey: ['discussions', discussionId, 'comments'] })
      qc.invalidateQueries({ queryKey: ['discussions', discussionId] })
      qc.invalidateQueries({ queryKey: ['community-feed'] })
    },
  })
}

export function useReplyToDiscussionComment(discussionId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ commentId, content }: { commentId: string; content: string }) =>
      communitiesAPI.replyToDiscussionComment(commentId, content),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['discussions', discussionId, 'comments'] })
      qc.invalidateQueries({ queryKey: ['discussions', discussionId] })
      qc.invalidateQueries({ queryKey: ['community-feed'] })
    },
  })
}
