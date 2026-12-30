import { githubReference } from '@/lib/github/reference'
import { telegramMessageIdFromSource } from '@/lib/telegram/message-id'
import { isSafeExternalUrl } from '@/lib/url/safe-external'
import type { Ticket } from '@/types'

/**
 * A link to the ticket's conversation on its own platform, or null when there
 * is none to give (email, Google Chat, an agent's ticket, or ids we don't have).
 */
export function conversationUrl(ticket: Ticket, discordGuildId: string | null): string | null {
  const { source_channel_id: channelId, source_message_id: messageId, source_thread_id: threadId } = ticket
  switch (ticket.source_platform) {
    case 'github':
      return githubReference(ticket)?.url ?? null
    case 'telegram':
      return channelId && messageId ? `https://t.me/c/${channelId.replace('-100', '')}/${telegramMessageIdFromSource(messageId)}` : null
    case 'slack':
    case 'discourse':
    case 'circle':
      return isSafeExternalUrl(ticket.source_url) ? ticket.source_url : null
    case 'discord': {
      // A forum or thread message lives in the thread, not its parent channel.
      const place = threadId ?? channelId
      return discordGuildId && place && messageId && !ticket.discord_deleted_at
        ? `https://discord.com/channels/${discordGuildId}/${place}/${messageId}`
        : null
    }
    default:
      return null
  }
}
