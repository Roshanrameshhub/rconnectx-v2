'use client'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { communitiesAPI } from '@/services/api'
import type { ApiCommunity, ApiDiscussion, ApiDiscussionComment } from '@/lib/types/api'
import { useAuthStore } from '@/lib/store'

function patchCommunityMembership(community: ApiCommunity, isMember: boolean): ApiCommunity {
  const wasMember = Boolean(community.is_member)
  let memberDelta = 0
  if (isMember && !wasMember) memberDelta = 1
  if (!isMember && wasMember) memberDelta = -1
  return {
    ...community,
    is_member: isMember,
    member_count: Math.max(0, (community.member_count ?? 0) + memberDelta),
  }
}

function patchCommunityList(
  list: ApiCommunity[] | undefined,
  communityId: string,
  isMember: boolean
): ApiCommunity[] | undefined {
  if (!list) return list
  return list.map((c) => (c.id === communityId ? patchCommunityMembership(c, isMember) : c))
}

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

function normalizeCommunities(communities: ApiCommunity[]): ApiCommunity[] {
  return communities.map((community) => {
    if (process.env.NODE_ENV === 'development' && community.is_member === undefined) {
      console.warn(
        '[useCommunities] GET /communities missing is_member for community:',
        community.id,
        community
      )
    }
    return {
      ...community,
      is_member: Boolean(community.is_member),
    }
  })
}

export function useCommunities() {
  return useQuery({
    queryKey: ['communities'] as const,
    queryFn: async () => {
      const { data } = await communitiesAPI.getAll()
      return normalizeCommunities((data.communities ?? []) as ApiCommunity[])
    },
    refetchOnMount: 'always',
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
    refetchOnMount: 'always',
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
    mutationFn: async (communityId: string) => {
      const list = qc.getQueryData<ApiCommunity[]>(['communities'])
      const single = qc.getQueryData<ApiCommunity>(['communities', communityId])
      if (list?.find((c) => c.id === communityId)?.is_member || single?.is_member) {
        return { message: 'Already joined' }
      }
      return communitiesAPI.join(communityId)
    },
    onMutate: async (communityId) => {
      await qc.cancelQueries({ queryKey: ['communities'] })

      const previousList = qc.getQueryData<ApiCommunity[]>(['communities'])
      const previousCommunity = qc.getQueryData<ApiCommunity>(['communities', communityId])

      const alreadyMember = previousList?.find((c) => c.id === communityId)?.is_member
        ?? previousCommunity?.is_member
      if (alreadyMember) return { previousList, previousCommunity, skipped: true }

      qc.setQueryData<ApiCommunity[]>(['communities'], (old) =>
        patchCommunityList(old, communityId, true)
      )
      qc.setQueryData<ApiCommunity>(['communities', communityId], (old) =>
        old ? patchCommunityMembership(old, true) : old
      )

      return { previousList, previousCommunity, skipped: false }
    },
    onError: (_err, communityId, context) => {
      if (context?.skipped) return
      if (context?.previousList) qc.setQueryData(['communities'], context.previousList)
      if (context?.previousCommunity) {
        qc.setQueryData(['communities', communityId], context.previousCommunity)
      }
    },
    onSettled: (_data, _err, communityId) => {
      qc.invalidateQueries({ queryKey: ['communities'] })
      qc.invalidateQueries({ queryKey: ['communities', communityId] })
      qc.invalidateQueries({ queryKey: ['community-feed'] })
    },
  })
}

export function useLeaveCommunity() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (communityId: string) => communitiesAPI.leave(communityId),
    onMutate: async (communityId) => {
      await qc.cancelQueries({ queryKey: ['communities'] })

      const previousList = qc.getQueryData<ApiCommunity[]>(['communities'])
      const previousCommunity = qc.getQueryData<ApiCommunity>(['communities', communityId])

      qc.setQueryData<ApiCommunity[]>(['communities'], (old) =>
        patchCommunityList(old, communityId, false)
      )
      qc.setQueryData<ApiCommunity>(['communities', communityId], (old) =>
        old ? patchCommunityMembership(old, false) : old
      )

      return { previousList, previousCommunity }
    },
    onError: (_err, communityId, context) => {
      if (context?.previousList) qc.setQueryData(['communities'], context.previousList)
      if (context?.previousCommunity) {
        qc.setQueryData(['communities', communityId], context.previousCommunity)
      }
    },
    onSettled: (_data, _err, communityId) => {
      qc.invalidateQueries({ queryKey: ['communities'] })
      qc.invalidateQueries({ queryKey: ['communities', communityId] })
      qc.removeQueries({ queryKey: ['communities', communityId, 'discussions'] })
      qc.invalidateQueries({ queryKey: ['community-feed'] })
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

      const me = useAuthStore.getState().user
      const optimisticComment: ApiDiscussionComment = {
        id: `temp-${Date.now()}`,
        content,
        created_at: new Date().toISOString(),
        author: {
          id: me?.id ?? 'me',
          name: me?.name ?? 'You',
          role: me?.role ?? 'user',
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

function patchDiscussionCommentInList(
  list: ApiDiscussionComment[] | undefined,
  commentId: string,
  patch: (c: ApiDiscussionComment) => ApiDiscussionComment
): ApiDiscussionComment[] | undefined {
  if (!list) return list
  return list.map((c) => (c.id === commentId ? patch(c) : c))
}

export function useUpdateDiscussionComment(discussionId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ commentId, content }: { commentId: string; content: string }) =>
      communitiesAPI.updateDiscussionComment(commentId, content),
    onMutate: async ({ commentId, content }) => {
      await qc.cancelQueries({ queryKey: ['discussions', discussionId, 'comments'] })
      const previous = qc.getQueriesData<ApiDiscussionComment[]>({
        queryKey: ['discussions', discussionId, 'comments'],
      })
      qc.setQueriesData<ApiDiscussionComment[]>(
        { queryKey: ['discussions', discussionId, 'comments'] },
        (current) => patchDiscussionCommentInList(current, commentId, (c) => ({ ...c, content }))
      )
      return { previous }
    },
    onError: (_err, _vars, context) => {
      context?.previous?.forEach(([key, data]) => {
        qc.setQueryData(key, data)
      })
    },
    onSettled: () => {
      qc.invalidateQueries({ queryKey: ['discussions', discussionId, 'comments'] })
    },
  })
}

export function useDeleteDiscussionComment(discussionId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (commentId: string) => communitiesAPI.deleteDiscussionComment(commentId),
    onMutate: async (commentId) => {
      await qc.cancelQueries({ queryKey: ['discussions', discussionId, 'comments'] })
      const previous = qc.getQueriesData<ApiDiscussionComment[]>({
        queryKey: ['discussions', discussionId, 'comments'],
      })
      qc.setQueriesData<ApiDiscussionComment[]>(
        { queryKey: ['discussions', discussionId, 'comments'] },
        (current) => current?.filter((c) => c.id !== commentId)
      )
      qc.setQueryData<ApiDiscussion>(['discussions', discussionId], (current) =>
        current
          ? { ...current, comments_count: Math.max(0, (current.comments_count ?? 1) - 1) }
          : current
      )
      return { previous }
    },
    onError: (_err, _vars, context) => {
      context?.previous?.forEach(([key, data]) => {
        qc.setQueryData(key, data)
      })
    },
    onSettled: () => {
      qc.invalidateQueries({ queryKey: ['discussions', discussionId, 'comments'] })
      qc.invalidateQueries({ queryKey: ['discussions', discussionId] })
      qc.invalidateQueries({ queryKey: ['community-feed'] })
    },
  })
}

export function useUpdateDiscussion() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({
      discussionId,
      data,
    }: {
      discussionId: string
      data: { title?: string; content?: string }
    }) => communitiesAPI.updateDiscussion(discussionId, data),
    onSuccess: (_data, { discussionId }) => {
      qc.invalidateQueries({ queryKey: ['discussions', discussionId] })
      qc.invalidateQueries({ queryKey: ['communities'] })
      qc.invalidateQueries({ queryKey: ['community-feed'] })
    },
  })
}

export function useDeleteDiscussion() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (discussionId: string) => communitiesAPI.deleteDiscussion(discussionId),
    onSuccess: (_data, discussionId) => {
      qc.removeQueries({ queryKey: ['discussions', discussionId] })
      qc.invalidateQueries({ queryKey: ['communities'] })
      qc.invalidateQueries({ queryKey: ['community-feed'] })
    },
  })
}
