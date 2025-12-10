// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

/// @notice Interface mínima de ERC20 (USDC na Arc)
interface IERC20 {
    function transfer(address to, uint256 amount) external returns (bool);

    function transferFrom(
        address from,
        address to,
        uint256 amount
    ) external returns (bool);

    function balanceOf(address account) external view returns (uint256);

    function allowance(
        address owner,
        address spender
    ) external view returns (uint256);
}

/// @notice Ownable simples
abstract contract Ownable {
    address public owner;

    event OwnershipTransferred(
        address indexed previousOwner,
        address indexed newOwner
    );

    constructor() {
        owner = msg.sender;
        emit OwnershipTransferred(address(0), msg.sender);
    }

    modifier onlyOwner() {
        require(msg.sender == owner, "Ownable: caller is not the owner");
        _;
    }

    function transferOwnership(address newOwner) external onlyOwner {
        require(newOwner != address(0), "new owner is zero");
        emit OwnershipTransferred(owner, newOwner);
        owner = newOwner;
    }
}

/// @notice Protecao simples contra reentrancia
contract ReentrancyGuard {
    uint256 private constant _NOT_ENTERED = 1;
    uint256 private constant _ENTERED = 2;

    uint256 private _status;

    constructor() {
        _status = _NOT_ENTERED;
    }

    modifier nonReentrant() {
        require(_status != _ENTERED, "ReentrancyGuard: reentrant call");
        _status = _ENTERED;
        _;
        _status = _NOT_ENTERED;
    }
}

/// @title ArcVoiceEscrow
/// @notice Escrow de pedidos de voz em USDC na Arc com SLA + refund + fee da plataforma
contract ArcVoiceEscrow is Ownable, ReentrancyGuard {
    IERC20 public immutable usdc;

    uint256 public constant BPS_DENOMINATOR = 10_000; // 100% em basis points
    uint256 public platformFeeBps; // ex: 500 = 5%
    address public feeRecipient;

    // Valores em USDC (6 decimais)
    uint256 public minAmount; // minimo por request, em unidades de 10^-6
    uint256 public defaultSlaSeconds; // ex: 900 = 15 minutos

    enum Status {
        Pending,
        Completed,
        Refunded
    }

    struct VoiceRequest {
        address payer;      // viewer
        address streamer;   // dono do canal
        uint256 amount;     // USDC (6 decimais)
        uint64 createdAt;
        uint64 deadline;    // timestamp limite para processar
        Status status;
        string text;        // mensagem do viewer
        string voiceId;     // id de voz da ElevenLabs
        string extra;       // JSON livre (nick, canal, etc)
    }

    mapping(uint256 => VoiceRequest) public requests;
    uint256 public lastRequestId;

    // Streamers habilitados
    mapping(address => bool) public allowedStreamers;

    // Enderecos que podem completar requests (backend/bot/streamer)
    mapping(address => bool) public processors;

    event VoiceRequestCreated(
        uint256 indexed id,
        address indexed payer,
        address indexed streamer,
        uint256 amount,
        uint64 deadline,
        string text,
        string voiceId,
        string extra
    );

    event VoiceRequestCompleted(
        uint256 indexed id,
        address indexed payer,
        address indexed streamer,
        uint256 amount,
        uint256 platformFee,
        string audioUri
    );

    event VoiceRequestRefunded(
        uint256 indexed id,
        address indexed payer,
        uint256 amount
    );

    event StreamerStatusUpdated(address indexed streamer, bool allowed);
    event ProcessorStatusUpdated(address indexed processor, bool allowed);
    event FeeConfigUpdated(uint256 platformFeeBps, address feeRecipient);
    event MinAmountUpdated(uint256 newMinAmount);
    event DefaultSlaUpdated(uint256 newSla);

    /// @param usdcErc20Address endereco da interface ERC20 de USDC na Arc
    ///        (testnet: 0x3600000000000000000000000000000000000000)
    constructor(
        address usdcErc20Address,
        uint256 _platformFeeBps,
        address _feeRecipient,
        uint256 _minAmount,
        uint256 _defaultSlaSeconds
    ) {
        require(usdcErc20Address != address(0), "USDC address required");
        require(_platformFeeBps <= BPS_DENOMINATOR, "fee too high");
        require(_feeRecipient != address(0), "fee recipient required");

        usdc = IERC20(usdcErc20Address);
        platformFeeBps = _platformFeeBps;
        feeRecipient = _feeRecipient;
        minAmount = _minAmount;
        defaultSlaSeconds = _defaultSlaSeconds;
    }

    // --------- Admin configs ---------

    function setStreamer(address streamer, bool allowed) external onlyOwner {
        allowedStreamers[streamer] = allowed;
        emit StreamerStatusUpdated(streamer, allowed);
    }

    function setProcessor(address processor, bool allowed) external onlyOwner {
        processors[processor] = allowed;
        emit ProcessorStatusUpdated(processor, allowed);
    }

    function setFeeConfig(
        uint256 _platformFeeBps,
        address _feeRecipient
    ) external onlyOwner {
        require(_platformFeeBps <= BPS_DENOMINATOR, "fee too high");
        require(_feeRecipient != address(0), "fee recipient required");
        platformFeeBps = _platformFeeBps;
        feeRecipient = _feeRecipient;
        emit FeeConfigUpdated(_platformFeeBps, _feeRecipient);
    }

    function setMinAmount(uint256 _minAmount) external onlyOwner {
        minAmount = _minAmount;
        emit MinAmountUpdated(_minAmount);
    }

    function setDefaultSlaSeconds(
        uint256 _defaultSlaSeconds
    ) external onlyOwner {
        defaultSlaSeconds = _defaultSlaSeconds;
        emit DefaultSlaUpdated(_defaultSlaSeconds);
    }

    // --------- Fluxo do viewer ---------

    /// @notice Cria um novo pedido de voz e trava o USDC no contrato.
    /// @param streamer endereco do streamer/canal
    /// @param amount quantia em USDC (6 decimais)
    /// @param customDeadline se 0, usa defaultSlaSeconds
    /// @param text mensagem do viewer
    /// @param voiceId id de voz para ElevenLabs
    /// @param extra JSON livre (nick, canal, idioma, etc)
    function createRequest(
        address streamer,
        uint256 amount,
        uint64 customDeadline,
        string calldata text,
        string calldata voiceId,
        string calldata extra
    ) external nonReentrant returns (uint256 id) {
        require(allowedStreamers[streamer], "streamer not allowed");
        require(amount >= minAmount, "amount too low");

        uint64 createdAt = uint64(block.timestamp);
        uint64 deadline = customDeadline != 0
            ? customDeadline
            : uint64(block.timestamp + defaultSlaSeconds);

        require(deadline > createdAt, "invalid deadline");

        // Puxa fundos p/ escrow
        bool ok = usdc.transferFrom(msg.sender, address(this), amount);
        require(ok, "USDC transferFrom failed");

        id = ++lastRequestId;

        VoiceRequest storage r = requests[id];
        r.payer = msg.sender;
        r.streamer = streamer;
        r.amount = amount;
        r.createdAt = createdAt;
        r.deadline = deadline;
        r.status = Status.Pending;
        r.text = text;
        r.voiceId = voiceId;
        r.extra = extra;

        emit VoiceRequestCreated(
            id,
            msg.sender,
            streamer,
            amount,
            deadline,
            text,
            voiceId,
            extra
        );
    }

    /// @notice Completa um pedido (áudio gerado com sucesso) e libera fundos.
    /// @dev Pode ser chamado pelo streamer, por um processor autorizado
    ///      (backend/bot), ou pelo owner.
    function completeRequest(
        uint256 id,
        string calldata audioUri
    ) external nonReentrant {
        VoiceRequest storage r = requests[id];
        require(r.payer != address(0), "unknown id");
        require(r.status == Status.Pending, "not pending");
        require(block.timestamp <= r.deadline, "expired");

        require(
            msg.sender == r.streamer ||
                processors[msg.sender] ||
                msg.sender == owner,
            "not authorized"
        );

        r.status = Status.Completed;

        uint256 fee = (r.amount * platformFeeBps) / BPS_DENOMINATOR;
        uint256 toStreamer = r.amount - fee;

        if (fee > 0) {
            require(usdc.transfer(feeRecipient, fee), "fee transfer failed");
        }
        require(
            usdc.transfer(r.streamer, toStreamer),
            "streamer transfer failed"
        );

        emit VoiceRequestCompleted(
            id,
            r.payer,
            r.streamer,
            r.amount,
            fee,
            audioUri
        );
    }

    /// @notice Caso ninguem tenha processado a tempo, o payer pode pedir refund.
    function refundExpired(uint256 id) external nonReentrant {
        VoiceRequest storage r = requests[id];
        require(r.payer != address(0), "unknown id");
        require(r.status == Status.Pending, "not pending");
        require(block.timestamp > r.deadline, "not expired");
        require(msg.sender == r.payer, "only payer");

        r.status = Status.Refunded;

        require(usdc.transfer(r.payer, r.amount), "refund transfer failed");

        emit VoiceRequestRefunded(id, r.payer, r.amount);
    }

    /// @notice Getter conveniente (struct inteira)
    function getRequest(
        uint256 id
    ) external view returns (VoiceRequest memory) {
        return requests[id];
    }
}
