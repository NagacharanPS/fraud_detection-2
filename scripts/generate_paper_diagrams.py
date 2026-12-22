import os
import matplotlib.pyplot as plt
import matplotlib.patches as patches
from matplotlib.patches import FancyBboxPatch, FancyArrowPatch, Circle, BoxStyle

# Set high DPI and professional academic font defaults
plt.rcParams['font.family'] = 'DejaVu Sans'
plt.rcParams['font.size'] = 10
plt.rcParams['axes.edgecolor'] = '#CBD5E1'

OUTPUT_DIR = r"c:\Users\nagac\Desktop\fraud-detection\paper_figures"
os.makedirs(OUTPUT_DIR, exist_ok=True)

# ----------------------------------------------------------------------
# 1. FIG 3: ONE-HOP TRANSACTION GRAPH (High-Resolution Publication Vector)
# ----------------------------------------------------------------------
def generate_fig3():
    fig, ax = plt.subplots(figsize=(7.5, 5.5), dpi=300)
    ax.set_xlim(-0.5, 9.5)
    ax.set_ylim(-0.8, 6.2)
    ax.axis('off')

    # Color Palette
    c_mule = '#EF4444'        # Red for suspected mule
    c_sender = '#BAE6FD'      # Soft Blue for distinct senders
    c_border_s = '#0284C7'    # Blue border
    c_new = '#86EFAC'         # Green for new sender
    c_border_new = '#16A34A'  # Green border
    c_old = '#E2E8F0'         # Gray for regular counterparty
    c_border_old = '#64748B'

    # Central receiver vj
    vj_pos = (5.0, 3.2)
    circle_vj = Circle(vj_pos, 0.55, facecolor=c_mule, edgecolor='#B91C1C', linewidth=2.2, zorder=5)
    ax.add_patch(circle_vj)
    ax.text(vj_pos[0], vj_pos[1], r'$v_j$', ha='center', va='center', fontsize=16, fontweight='bold', color='white', zorder=6)

    # Dashed box around distinct senders (v1 .. v4)
    sender_box = FancyBboxPatch((0.2, 0.8), 1.5, 4.4,
                                boxstyle="round,pad=0.25,rounding_size=0.2",
                                facecolor='#FFF7ED', edgecolor='#EA580C',
                                linestyle='--', linewidth=1.5, zorder=1)
    ax.add_patch(sender_box)
    ax.text(0.95, 0.45, 'distinct senders\nin last ' + r'$\Delta t = 1\ \mathrm{h}$',
            ha='center', va='top', fontsize=10, fontweight='bold', color='#C2410C')

    # Senders v1, v2, v3, v4
    senders = [
        (0.95, 4.8, r'$v_1$', '₹4,900, 10:02'),
        (0.95, 3.8, r'$v_2$', '₹4,900, 10:11'),
        (0.95, 2.7, r'$v_3$', '₹4,900, 10:24'),
        (0.95, 1.6, r'$v_4$', '₹4,900, 10:39')
    ]

    for x, y, label, tx_info in senders:
        c = Circle((x, y), 0.38, facecolor=c_sender, edgecolor=c_border_s, linewidth=1.8, zorder=4)
        ax.add_patch(c)
        ax.text(x, y, label, ha='center', va='center', fontsize=12, fontweight='bold', color='#0F172A', zorder=5)

        # Arrow to vj
        arrow = FancyArrowPatch((x + 0.4, y), (vj_pos[0] - 0.52, vj_pos[1] + (y - 3.2)*0.15),
                                arrowstyle='-|>', mutation_scale=14,
                                color='#475569', linewidth=1.6, zorder=3)
        ax.add_patch(arrow)

        # Edge label
        mid_x = (x + vj_pos[0]) / 2.0 - 0.25
        mid_y = (y + vj_pos[1]) / 2.0 + 0.08
        ax.text(mid_x, mid_y, tx_info, ha='center', va='bottom', fontsize=8.5, color='#334155', fontweight='bold')

    # Counterparty node vk (regular established sender)
    vk_pos = (8.4, 4.3)
    c_vk = Circle(vk_pos, 0.40, facecolor=c_old, edgecolor=c_border_old, linewidth=1.8, zorder=4)
    ax.add_patch(c_vk)
    ax.text(vk_pos[0], vk_pos[1], r'$v_k$', ha='center', va='center', fontsize=12, fontweight='bold', color='#1E293B', zorder=5)

    # Arrow from vk to vj
    arrow_k = FancyArrowPatch((vk_pos[0] - 0.42, vk_pos[1] - 0.1), (vj_pos[0] + 0.54, vj_pos[1] + 0.2),
                              arrowstyle='-|>', mutation_scale=14,
                              color='#64748B', linewidth=1.6, zorder=3)
    ax.add_patch(arrow_k)
    ax.text(7.2, 4.4, '2 earlier transfers (previous days)\n' + r'$\kappa(v_k, v_j) = 2$',
            ha='center', va='bottom', fontsize=9, color='#475569')

    # New transfer from vi
    vi_pos = (7.3, 0.4)
    c_vi = Circle(vi_pos, 0.45, facecolor=c_new, edgecolor=c_border_new, linewidth=2.2, zorder=4)
    ax.add_patch(c_vi)
    ax.text(vi_pos[0], vi_pos[1], r'$v_i$', ha='center', va='center', fontsize=14, fontweight='bold', color='#14532D', zorder=5)

    # Bold green arrow from vi to vj
    arrow_new = FancyArrowPatch((vi_pos[0] - 0.35, vi_pos[1] + 0.35), (vj_pos[0] + 0.32, vj_pos[1] - 0.45),
                                arrowstyle='-|>', mutation_scale=18,
                                color='#15803D', linewidth=2.4, zorder=4)
    ax.add_patch(arrow_new)
    ax.text(7.1, 1.8, 'new transfer: ' + r'$w(e_{ij}) = $' + '₹4,800,\n' +
                      r'$\tau(e_{ij}) = 10:52,\ \kappa(v_i, v_j) = 0$',
            ha='center', va='top', fontsize=9.5, color='#166534', fontweight='bold')

    # Suspected mule hub speech/annotation bubble
    bubble = FancyBboxPatch((3.0, 4.7), 4.0, 1.15,
                            boxstyle="round,pad=0.25,rounding_size=0.3",
                            facecolor='#FEF2F2', edgecolor='#DC2626',
                            linewidth=1.8, zorder=7)
    ax.add_patch(bubble)
    ax.text(5.0, 5.5, r'$C_{\mathrm{in}}(v_j, 1\ \mathrm{h}) = 4 \geq 3$', ha='center', va='center',
            fontsize=12, fontweight='bold', color='#B91C1C', zorder=8)
    ax.text(5.0, 5.0, '⇒ suspected mule hub', ha='center', va='center',
            fontsize=11.5, fontweight='bold', color='#991B1B', zorder=8)

    # Footnote note
    ax.text(4.5, -0.65, 'only one-hop edges into and out of ' + r'$v_i,\ v_j$' + ' are queried',
            ha='center', va='center', fontsize=10, style='italic', color='#64748B')

    plt.tight_layout()
    out_path = os.path.join(OUTPUT_DIR, 'fig3_one_hop_transaction_graph.png')
    plt.savefig(out_path, dpi=300, bbox_inches='tight')
    plt.close()
    print("Saved Fig 3:", out_path)

# ----------------------------------------------------------------------
# 2. FIG 4: 33-D FEATURE EXTRACTION & RISK SCORING PIPELINE
# ----------------------------------------------------------------------
def generate_fig4():
    fig, ax = plt.subplots(figsize=(8.0, 9.8), dpi=300)
    ax.set_xlim(0, 10)
    ax.set_ylim(-0.3, 11.2)
    ax.axis('off')

    def draw_box(x, y, w, h, title, subtext='', bg='#FFFFFF', border='#CBD5E1', t_color='#0F172A', s_color='#475569', round_size=0.15, lw=1.5):
        box = FancyBboxPatch((x, y), w, h, boxstyle=f"round,pad=0.12,rounding_size={round_size}",
                             facecolor=bg, edgecolor=border, linewidth=lw, zorder=3)
        ax.add_patch(box)
        if subtext:
            ax.text(x + w/2.0, y + h*0.62, title, ha='center', va='center', fontsize=10, fontweight='bold', color=t_color, zorder=4)
            ax.text(x + w/2.0, y + h*0.28, subtext, ha='center', va='center', fontsize=8.2, color=s_color, zorder=4)
        else:
            ax.text(x + w/2.0, y + h/2.0, title, ha='center', va='center', fontsize=10.5, fontweight='bold', color=t_color, zorder=4)

    def draw_arrow(y_start, y_end, x=5.0):
        arr = FancyArrowPatch((x, y_start), (x, y_end),
                              arrowstyle='-|>', mutation_scale=14,
                              color='#64748B', linewidth=1.8, zorder=2)
        ax.add_patch(arr)

    # 1. Incoming transaction
    draw_box(1.5, 10.1, 7.0, 0.85,
             "Incoming transaction", "(sender, receiver, amount, time, device)",
             bg='#EFF6FF', border='#3B82F6', t_color='#1E3A8A', s_color='#1E40AF', round_size=0.2)

    draw_arrow(10.1, 9.5)

    # 2. Validation and ledger lookup
    draw_box(2.6, 8.85, 4.8, 0.65,
             "Validation and ledger lookup", "",
             bg='#F1F5F9', border='#64748B', t_color='#1E293B', round_size=0.15)

    draw_arrow(8.85, 8.2)

    # 3. Dashed big box for Feature extraction
    big_box = FancyBboxPatch((0.4, 3.85), 9.2, 4.35,
                             boxstyle="round,pad=0.18,rounding_size=0.25",
                             facecolor='#FFFDF5', edgecolor='#D97706',
                             linestyle='--', linewidth=1.6, zorder=1)
    ax.add_patch(big_box)
    ax.text(5.0, 8.0, "Feature extraction from ledger history (33 features)",
            ha='center', va='center', fontsize=11.5, fontweight='bold', color='#92400E', zorder=2)

    # 6 feature categories in 3 rows x 2 cols
    cats = [
        # Col 1
        (0.65, 6.55, 4.25, 1.15, "Sender history (7)", "amount, average, max,\nratios, deviation, z-score"),
        (0.65, 5.25, 4.25, 1.15, "Device and time (7)", "device use; hour, day,\nnight, unusual time"),
        (0.65, 3.95, 4.25, 1.15, "One-hop graph (7)", "degrees, fan-in, fan-out,\ncircular flag; counterparty"),
        # Col 2
        (5.1, 6.55, 4.25, 1.15, "Receiver history (3)", "count, distinct senders,\naverage amount"),
        (5.1, 5.25, 4.25, 1.15, "Transaction velocity (6)", "5 min to 24 h windows,\ntime since last"),
        (5.1, 3.95, 4.25, 1.15, "Trust and anomaly (3)", "sender/receiver trust,\nbehavioural score"),
    ]

    for x, y, w, h, t, s in cats:
        draw_box(x, y, w, h, t, s, bg='#FEF9C3', border='#CA8A04', t_color='#78350F', s_color='#854D0E', round_size=0.18, lw=1.4)

    draw_arrow(3.85, 3.25)

    # 4. 33-dimensional feature vector
    draw_box(1.8, 2.65, 6.4, 0.60,
             "33-dimensional feature vector " + r"$\mathbf{x} \in \mathbb{R}^{33}$", "",
             bg='#FEF08A', border='#EAB308', t_color='#713F12', round_size=0.18, lw=1.6)

    draw_arrow(2.65, 2.05)

    # 5. HGB classifier
    draw_box(1.5, 1.45, 7.0, 0.60,
             "HGB classifier → fraud probability " + r"$P(\mathrm{fraud} \mid \mathbf{x})$", "",
             bg='#EDE9FE', border='#8B5CF6', t_color='#4C1D95', round_size=0.18, lw=1.6)

    draw_arrow(1.45, 0.95)

    # 6. Risk Tier and Action Badges (4 colors)
    tiers = [
        (0.4, 0.35, 2.1, 0.60, "Low: approve\n(0–30)", '#DCFCE7', '#16A34A', '#14532D'),
        (2.7, 0.35, 2.1, 0.60, "Medium: OTP\n(31–60)", '#FEF3C7', '#D97706', '#78350F'),
        (5.0, 0.35, 2.1, 0.60, "High: face\n(61–85)", '#FFEDD5', '#EA580C', '#7C2D12'),
        (7.3, 0.35, 2.3, 0.60, "Critical: freeze\n(86–100)", '#FEE2E2', '#DC2626', '#7F1D1D')
    ]

    for x, y, w, h, label, bg, border, tc in tiers:
        box = FancyBboxPatch((x, y), w, h, boxstyle="round,pad=0.1,rounding_size=0.15",
                             facecolor=bg, edgecolor=border, linewidth=1.5, zorder=3)
        ax.add_patch(box)
        ax.text(x + w/2.0, y + h/2.0, label, ha='center', va='center', fontsize=8.8, fontweight='bold', color=tc, zorder=4)

    ax.text(5.0, 0.0, 'risk tier and action (Table III)',
            ha='center', va='center', fontsize=9.5, style='italic', color='#64748B')

    plt.tight_layout()
    out_path = os.path.join(OUTPUT_DIR, 'fig4_feature_extraction_pipeline.png')
    plt.savefig(out_path, dpi=300, bbox_inches='tight')
    plt.close()
    print("Saved Fig 4:", out_path)

# ----------------------------------------------------------------------
# 3. FIG 1: THREE-TIER SYSTEM ARCHITECTURE
# ----------------------------------------------------------------------
def generate_fig1():
    fig, ax = plt.subplots(figsize=(10.0, 4.6), dpi=300)
    ax.set_xlim(0, 10.5)
    ax.set_ylim(-0.2, 5.2)
    ax.axis('off')

    def draw_tier(x, y, w, h, title, subtitle, items, bg='#FFFFFF', border='#CBD5E1', header_bg='#F8FAFC'):
        # Outer card
        card = FancyBboxPatch((x, y), w, h, boxstyle="round,pad=0.15,rounding_size=0.2",
                              facecolor=bg, edgecolor=border, linewidth=2.0, zorder=1)
        ax.add_patch(card)
        # Header banner
        header = FancyBboxPatch((x, y + h - 0.95), w, 0.95, boxstyle="round,pad=0.15,rounding_size=0.2",
                                facecolor=header_bg, edgecolor=border, linewidth=1.5, zorder=2)
        ax.add_patch(header)
        ax.text(x + w/2.0, y + h - 0.35, title, ha='center', va='center', fontsize=10.5, fontweight='bold', color='#0F172A', zorder=3)
        ax.text(x + w/2.0, y + h - 0.70, subtitle, ha='center', va='center', fontsize=9.0, fontweight='semibold', color='#475569', zorder=3)

        # Internal component rows
        row_h = (h - 1.25) / len(items)
        for i, item in enumerate(items):
            ry = y + h - 1.25 - (i + 1) * row_h + 0.05
            rbox = FancyBboxPatch((x + 0.2, ry), w - 0.4, row_h - 0.08,
                                  boxstyle="round,pad=0.08,rounding_size=0.12",
                                  facecolor='#FFFFFF', edgecolor='#CBD5E1', linewidth=1.2, zorder=3)
            ax.add_patch(rbox)
            ax.text(x + w/2.0, ry + (row_h - 0.08)/2.0, item, ha='center', va='center', fontsize=8.8, fontweight='medium', color='#1E293B', zorder=4)

    # 1. Presentation Tier
    draw_tier(0.2, 0.2, 3.0, 4.6, "Presentation tier", "(React 18 + Vite)",
              ["Payment form", "Risk scorecard", "Grounded evidence view",
               "Face-verification camera", "OTP entry dialog", "Cytoscape.js graph view"],
              bg='#F8FAFC', border='#64748B', header_bg='#E2E8F0')

    # Bidirectional arrow: HTTPS
    arr1 = FancyArrowPatch((3.25, 2.5), (3.65, 2.5), arrowstyle='<|-|>', mutation_scale=12,
                           color='#0284C7', linewidth=2.0, zorder=5)
    ax.add_patch(arr1)
    ax.text(3.45, 2.75, 'HTTPS', ha='center', va='bottom', fontsize=8.5, fontweight='bold', color='#0284C7')

    # 2. Application Tier
    draw_tier(3.7, 0.2, 3.1, 4.6, "Application tier", "(Express.js on Node.js)",
              ["REST API endpoints", "Baseline & counterparty lookup", "Feature-vector assembly",
               "Graph fan-in query", "OTP issue and verification", "Evidence compiler"],
              bg='#F8FAFC', border='#64748B', header_bg='#E2E8F0')

    # Bidirectional arrow: HTTP
    arr2 = FancyArrowPatch((6.85, 2.5), (7.25, 2.5), arrowstyle='<|-|>', mutation_scale=12,
                           color='#0284C7', linewidth=2.0, zorder=5)
    ax.add_patch(arr2)
    ax.text(7.05, 2.75, 'HTTP', ha='center', va='bottom', fontsize=8.5, fontweight='bold', color='#0284C7')

    # 3. Intelligence & Data Tier
    draw_tier(7.3, 0.2, 3.0, 4.6, "Intelligence and data tier", "(Python ML + SQLite)",
              ["Python ML service (HGB model)", "OpenCV YuNet face detector", "OpenCV SFace (128-D)",
               "SQLite: users, face templates", "SQLite: transaction ledger", "Relationship records"],
              bg='#F8FAFC', border='#64748B', header_bg='#E2E8F0')

    plt.tight_layout()
    out_path = os.path.join(OUTPUT_DIR, 'fig1_three_tier_architecture.png')
    plt.savefig(out_path, dpi=300, bbox_inches='tight')
    plt.close()
    print("Saved Fig 1:", out_path)

# ----------------------------------------------------------------------
# 4. FIG 2: PRE-TRANSACTION WORKFLOW
# ----------------------------------------------------------------------
def generate_fig2():
    fig, ax = plt.subplots(figsize=(10.0, 2.4), dpi=300)
    ax.set_xlim(0, 10.0)
    ax.set_ylim(-0.1, 2.2)
    ax.axis('off')

    steps = [
        (0.2, "Transfer\nrequest", 1.25),
        (1.85, "Feature\nextraction\n(33 features)", 1.5),
        (3.75, "HGB model:\nfraud\nprobability", 1.4),
        (5.55, "Risk score\n(0 to 100)", 1.3),
        (7.25, "Tier and action:\nLow - approve\nMedium - OTP\nHigh - face\nCritical - freeze", 1.8),
        (9.4, "Ledger update,\nalert and\nevidence", 0.0) # placeholder for right end
    ]

    # Re-calculate even layout for 6 boxes
    box_w = 1.35
    gap = 0.28
    boxes = [
        "Transfer\nrequest",
        "Feature\nextraction\n(33 features)",
        "HGB model:\nfraud\nprobability",
        "Risk score\n(0 to 100)",
        "Tier and action:\nLow - approve\nMedium - OTP\nHigh - face\nCritical - freeze",
        "Ledger update,\nalert and\nevidence"
    ]
    total_w = len(boxes) * box_w + (len(boxes)-1) * gap
    start_x = (10.0 - total_w) / 2.0

    for i, btext in enumerate(boxes):
        bx = start_x + i * (box_w + gap)
        box = FancyBboxPatch((bx, 0.25), box_w, 1.6, boxstyle="round,pad=0.1,rounding_size=0.15",
                             facecolor='#F8FAFC', edgecolor='#334155', linewidth=1.5, zorder=2)
        ax.add_patch(box)
        fs = 8.2 if i == 4 else 8.8
        ax.text(bx + box_w/2.0, 1.05, btext, ha='center', va='center', fontsize=fs, fontweight='medium', color='#0F172A', zorder=3)

        if i < len(boxes) - 1:
            arr = FancyArrowPatch((bx + box_w + 0.03, 1.05), (bx + box_w + gap - 0.03, 1.05),
                                  arrowstyle='-|>', mutation_scale=12,
                                  color='#475569', linewidth=1.8, zorder=4)
            ax.add_patch(arr)

    plt.tight_layout()
    out_path = os.path.join(OUTPUT_DIR, 'fig2_risk_evaluation_workflow.png')
    plt.savefig(out_path, dpi=300, bbox_inches='tight')
    plt.close()
    print("Saved Fig 2:", out_path)

if __name__ == '__main__':
    generate_fig1()
    generate_fig2()
    generate_fig3()
    generate_fig4()
