/**
 * Coordination between the surfaces that show the one conversation with the assistant (T42 Q20/Q21,
 * T50 Q23/Q25). The turns themselves live in the assistant host (T49 `useAssistantConversation`);
 * this module only decides who takes a dictation transcript and whether the side panel may open on
 * its own.
 */
let voiceOwner: string | null = null;
let inline = 0;

export const claimVoice = (surface: string) => {
  voiceOwner = surface;
};
export const ownsVoice = (surface: string) => voiceOwner === surface;
/** The surface that started the recording takes the transcript; with nobody (or a surface gone), the panel. */
export const takesTranscript = (surface: string) => voiceOwner === surface || (voiceOwner === null && surface === "panel");

/** While an inline answer (Inicio's card) is on screen, the side panel does not open by itself. */
export function registerInline(surface: string): () => void {
  inline += 1;
  return () => {
    inline -= 1;
    if (voiceOwner === surface) voiceOwner = null;
  };
}
export const hasInlineSurface = () => inline > 0;
